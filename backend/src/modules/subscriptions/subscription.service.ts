import type { Prisma, Subscription, SubscriptionStatus } from '@prisma/client';
import { prisma } from '../../config/database';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../utils/errors';
import { generateInvoiceNumber } from '../../utils/crypto';
import { getEntitlement, getGracePeriodDays, getUsage } from './entitlements';
import {
  cancelRazorpaySubscription,
  createRazorpaySubscription,
  fetchRazorpaySubscription,
  verifyPaymentSignature,
  type RazorpaySubscription,
} from './razorpay';

function toDate(seconds?: number): Date | null {
  return seconds ? new Date(seconds * 1000) : null;
}

function mapStatus(status: string): SubscriptionStatus {
  switch (status) {
    case 'active':
    case 'authenticated':
      return 'active';
    case 'pending':
      return 'pending';
    case 'cancelled':
      return 'cancelled';
    case 'completed':
      return 'expired';
    case 'paused':
      return 'suspended';
    case 'expired':
      return 'expired';
    default:
      return 'past_due';
  }
}

export async function checkout(userId: string, planId: string, isUpgrade = false) {
  // A verified email is required before money is charged. Chatbot configuration can
  // still be explored before verification, but billing must be attributable.
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { emailVerifiedAt: true },
  });
  if (!user?.emailVerifiedAt) throw new ForbiddenError('Verify your email before starting a subscription');
  const plan = await prisma.subscriptionPlan.findFirst({
    where: { id: planId, isActive: true, deletedAt: null },
  });
  if (!plan) throw new NotFoundError('Plan not found');
  if (!plan.razorpayPlanId) throw new BadRequestError('This plan is not yet configured for Razorpay');
  const current = await getEntitlement(userId);
  if (current?.usable && !isUpgrade && current.planId === plan.id) {
    throw new ConflictError('You are already subscribed to this plan');
  }

  const razorpaySubscription = await createRazorpaySubscription({
    planId: plan.razorpayPlanId,
    userId,
  });

  const subscription = await prisma.subscription.create({
    data: {
      userId,
      planId: plan.id,
      razorpaySubscriptionId: razorpaySubscription.id,
      status: 'pending',
      currentPeriodStart: toDate(razorpaySubscription.current_start),
      currentPeriodEnd: toDate(razorpaySubscription.current_end),
    },
  });

  return {
    keyId: process.env.RAZORPAY_KEY_ID,
    subscriptionId: razorpaySubscription.id,
    shortUrl: razorpaySubscription.short_url ?? null,
    status: subscription.status,
    amount: Number(plan.price),
    currency: plan.currency,
    billingCycle: plan.billingCycle,
    planName: plan.name,
  };
}

export async function verifyPayment(
  userId: string,
  input: { subscriptionId: string; paymentId: string; signature: string },
) {
  const subscription = await prisma.subscription.findFirst({
    where: { razorpaySubscriptionId: input.subscriptionId, userId },
  });
  if (!subscription) throw new NotFoundError('Subscription not found');
  if (!verifyPaymentSignature(input.subscriptionId, input.paymentId, input.signature)) {
    throw new ForbiddenError('Payment signature verification failed');
  }

  // Backend-side verification with Razorpay: the frontend's word is never sufficient.
  const remote = await fetchRazorpaySubscription(input.subscriptionId);
  if (!['active', 'authenticated'].includes(remote.status)) {
    throw new BadRequestError('Payment has not been confirmed by Razorpay yet');
  }

  await activateSubscription(subscription.id, remote);
  await recordPayment({
    subscriptionId: subscription.id,
    userId,
    razorpayPaymentId: input.paymentId,
    razorpaySubscriptionId: input.subscriptionId,
    amount: Number((await prisma.subscription.findUniqueOrThrow({ where: { id: subscription.id }, include: { plan: true } })).plan.price),
    currency: 'INR',
    status: 'captured',
    paidAt: new Date(),
  });
  return getEntitlement(userId);
}

async function activateSubscription(
  subscriptionId: string,
  remote?: RazorpaySubscription,
  status?: SubscriptionStatus,
): Promise<void> {
  const subscription = await prisma.subscription.findUnique({ where: { id: subscriptionId } });
  if (!subscription) return;
  const nextStatus = status ?? mapStatus(remote?.status ?? 'active');
  const graceDays = await getGracePeriodDays();

  await prisma.subscription.update({
    where: { id: subscriptionId },
    data: {
      status: nextStatus,
      currentPeriodStart: remote ? toDate(remote.current_start) : undefined,
      currentPeriodEnd: remote ? toDate(remote.current_end) : undefined,
      nextBillingAt: remote ? toDate(remote.next_charge_at) : undefined,
      gracePeriodEndsAt:
        nextStatus === 'past_due'
          ? (subscription.gracePeriodEndsAt ?? new Date(Date.now() + graceDays * 86_400_000))
          : null,
      cancelledAt: nextStatus === 'cancelled' ? new Date() : undefined,
    },
  });

  if (nextStatus === 'active') {
    // Upgrade/downgrade: only one usable subscription per customer.
    await prisma.subscription.updateMany({
      where: { userId: subscription.userId, id: { not: subscriptionId }, status: { in: ['active', 'past_due'] } },
      data: { status: 'cancelled', cancelledAt: new Date() },
    });
    await prisma.chatbot.updateMany({
      where: { ownerId: subscription.userId, deletedAt: null },
      data: { subscriptionId },
    });
  }
}

async function recordPayment(params: {
  subscriptionId: string | null;
  userId?: string;
  razorpayPaymentId?: string;
  razorpayOrderId?: string;
  razorpaySubscriptionId?: string;
  amount: number;
  currency: string;
  status: 'captured' | 'failed' | 'pending' | 'refunded';
  method?: string;
  failureReason?: string;
  paidAt?: Date;
}): Promise<void> {
  const user =
    params.userId ??
    (params.subscriptionId
      ? (await prisma.subscription.findUnique({ where: { id: params.subscriptionId }, select: { userId: true } }))?.userId
      : undefined);
  if (!user) return;
  const existing = params.razorpayPaymentId
    ? await prisma.payment.findUnique({ where: { razorpayPaymentId: params.razorpayPaymentId } })
    : null;
  if (existing) return;
  const all = await prisma.payment.findMany({ where: { userId: user }, orderBy: { createdAt: 'desc' }, take: 1 });
  const sequence = all.length + 1;
  await prisma.payment.create({
    data: {
      userId: user,
      subscriptionId: params.subscriptionId,
      razorpayPaymentId: params.razorpayPaymentId,
      razorpayOrderId: params.razorpayOrderId,
      razorpaySubscriptionId: params.razorpaySubscriptionId,
      amount: params.amount,
      currency: params.currency,
      status: params.status,
      method: params.method,
      failureReason: params.failureReason,
      paidAt: params.paidAt,
      invoiceNumber: params.status === 'captured' ? generateInvoiceNumber() : `FAIL-${Date.now()}-${sequence}`,
    },
  });
}

type WebhookPayload = {
  event?: string;
  event_id?: string;
  payload?: {
    subscription?: { entity?: RazorpaySubscription & { notes?: Record<string, string> } };
    payment?: {
      entity?: {
        id?: string;
        subscription_id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
        method?: string;
        error_description?: string;
      };
    };
  };
};

export async function processWebhookEvent(payload: WebhookPayload): Promise<void> {
  const eventType = payload.event ?? 'unknown';
  const subscriptionEntity = payload.payload?.subscription?.entity;
  const paymentEntity = payload.payload?.payment?.entity;
  const razorpaySubscriptionId = subscriptionEntity?.id ?? paymentEntity?.subscription_id;
  if (!razorpaySubscriptionId) return;

  const subscription = await prisma.subscription.findFirst({ where: { razorpaySubscriptionId } });
  if (!subscription) return; // Unrelated subscription — ignore safely.

  if (eventType.startsWith('subscription.')) {
    await activateSubscription(subscription.id, subscriptionEntity as RazorpaySubscription, mapStatus(subscriptionEntity?.status ?? 'active'));
    if (eventType === 'subscription.charged' && paymentEntity?.id) {
      await recordPayment({
        subscriptionId: subscription.id,
        razorpayPaymentId: paymentEntity.id,
        razorpayOrderId: paymentEntity.order_id,
        razorpaySubscriptionId,
        amount: (paymentEntity.amount ?? 0) / 100,
        currency: paymentEntity.currency ?? 'INR',
        status: 'captured',
        method: paymentEntity.method,
        paidAt: new Date(),
      });
    }
    return;
  }

  if (eventType === 'payment.captured') {
    await activateSubscription(subscription.id, undefined, 'active');
    await recordPayment({
      subscriptionId: subscription.id,
      razorpayPaymentId: paymentEntity?.id,
      razorpayOrderId: paymentEntity?.order_id,
      razorpaySubscriptionId,
      amount: (paymentEntity?.amount ?? 0) / 100,
      currency: paymentEntity?.currency ?? 'INR',
      status: 'captured',
      method: paymentEntity?.method,
      paidAt: new Date(),
    });
    return;
  }

  if (eventType === 'payment.failed') {
    const graceDays = await getGracePeriodDays();
    await prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        status: 'past_due',
        gracePeriodEndsAt: subscription.gracePeriodEndsAt ?? new Date(Date.now() + graceDays * 86_400_000),
      },
    });
    await recordPayment({
      subscriptionId: subscription.id,
      razorpayPaymentId: paymentEntity?.id,
      razorpayOrderId: paymentEntity?.order_id,
      razorpaySubscriptionId,
      amount: (paymentEntity?.amount ?? 0) / 100,
      currency: paymentEntity?.currency ?? 'INR',
      status: 'failed',
      method: paymentEntity?.method,
      failureReason: paymentEntity?.error_description,
    });
  }
}

export async function cancelSubscription(userId: string, subscriptionId: string): Promise<void> {
  const subscription = await prisma.subscription.findFirst({ where: { id: subscriptionId, userId } });
  if (!subscription) throw new NotFoundError('Subscription not found');
  if (['cancelled', 'expired'].includes(subscription.status)) return;
  if (subscription.razorpaySubscriptionId) {
    await cancelRazorpaySubscription(subscription.razorpaySubscriptionId).catch(() => undefined);
  }
  await prisma.subscription.update({
    where: { id: subscriptionId },
    data: { status: 'cancelled', cancelledAt: new Date() },
  });
  await prisma.chatbot.updateMany({
    where: { ownerId: userId, subscriptionId },
    data: { status: 'SUSPENDED' },
  });
}

export async function listSubscriptions(userId: string) {
  return prisma.subscription.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: { plan: { include: { product: { select: { name: true, slug: true } } } } },
  });
}

export async function listPayments(userId: string) {
  return prisma.payment.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
}

export async function getBilling(userId: string) {
  const [entitlement, usage, payments] = await Promise.all([
    getEntitlement(userId),
    getUsage(userId),
    listPayments(userId),
  ]);
  return { subscription: entitlement, usage, payments };
}

export async function adminListSubscriptions() {
  return prisma.subscription.findMany({
    orderBy: { createdAt: 'desc' },
    take: 500,
    include: {
      user: { select: { id: true, name: true, email: true } },
      plan: { select: { name: true, billingCycle: true, price: true } },
    },
  });
}

export async function adminListPayments() {
  return prisma.payment.findMany({
    orderBy: { createdAt: 'desc' },
    take: 500,
    include: { user: { select: { id: true, name: true, email: true } } },
  });
}

export function subscriptionSelect(): Prisma.SubscriptionSelect {
  return { id: true, status: true, userId: true, planId: true };
}
