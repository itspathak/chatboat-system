import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { ForbiddenError } from '../../utils/errors';
import type { SubscriptionStatus } from '@prisma/client';

export type Entitlement = {
  subscriptionId: string;
  status: SubscriptionStatus;
  productId: string;
  planId: string;
  limits: {
    messages: number;
    tokens: number;
    documents: number;
    pages: number;
    chatbots: number;
  };
  currentPeriodEnd: Date | null;
  gracePeriodEndsAt: Date | null;
  usable: boolean;
  price: number;
  currency: string;
  planName: string;
};

export function isUsableSubscription(status: SubscriptionStatus, graceEnd: Date | null): boolean {
  if (status === 'active') return true;
  if (status === 'past_due' && graceEnd && graceEnd.getTime() > Date.now()) return true;
  return false;
}

export async function getEntitlement(userId: string): Promise<Entitlement | null> {
  const include = { plan: { include: { product: true } } } as const;
  // Prefer a usable subscription over a newly-created pending checkout so an upgrade
  // in progress never interrupts existing chatbot service.
  const subscription =
    (await prisma.subscription.findFirst({
      where: { userId, status: { in: ['active', 'past_due'] } },
      orderBy: { createdAt: 'desc' },
      include,
    })) ??
    (await prisma.subscription.findFirst({
      where: { userId, status: { in: ['pending', 'suspended'] } },
      orderBy: { createdAt: 'desc' },
      include,
    }));
  if (!subscription) return null;
  const { plan } = subscription;
  return {
    subscriptionId: subscription.id,
    status: subscription.status,
    productId: plan.productId,
    planId: plan.id,
    limits: {
      messages: plan.messageLimit,
      tokens: plan.tokenLimit,
      documents: plan.documentLimit,
      pages: plan.websitePageLimit,
      chatbots: plan.maxChatbots,
    },
    currentPeriodEnd: subscription.currentPeriodEnd,
    gracePeriodEndsAt: subscription.gracePeriodEndsAt,
    usable: isUsableSubscription(subscription.status, subscription.gracePeriodEndsAt),
    price: Number(plan.price),
    currency: plan.currency,
    planName: plan.name,
  };
}

export async function requireEntitlement(userId: string): Promise<Entitlement> {
  const entitlement = await getEntitlement(userId);
  if (!entitlement || !entitlement.usable) {
    throw new ForbiddenError('An active subscription is required for this action');
  }
  return entitlement;
}

export function monthStart(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

export async function getUsage(userId: string, chatbotId?: string) {
  const periodStart = monthStart();
  const aggregate = await prisma.usageRecord.aggregate({
    where: { userId, periodStart, ...(chatbotId ? { chatbotId } : {}) },
    _sum: { messages: true, tokensIn: true, tokensOut: true, documents: true, pages: true, estimatedCost: true },
  });
  return {
    periodStart,
    messages: aggregate._sum.messages ?? 0,
    tokens: (aggregate._sum.tokensIn ?? 0) + (aggregate._sum.tokensOut ?? 0),
    documents: aggregate._sum.documents ?? 0,
    pages: aggregate._sum.pages ?? 0,
    estimatedCost: Number(aggregate._sum.estimatedCost ?? 0),
  };
}

export async function countOwnedResources(userId: string) {
  const [chatbots, documents, pages] = await Promise.all([
    prisma.chatbot.count({ where: { ownerId: userId, deletedAt: null } }),
    prisma.knowledgeSource.count({
      where: { type: { in: ['DOCUMENT'] }, knowledgeBase: { chatbot: { ownerId: userId, deletedAt: null } }, deletedAt: null },
    }),
    prisma.knowledgeSource.count({
      where: { type: 'WEBSITE', knowledgeBase: { chatbot: { ownerId: userId, deletedAt: null } }, deletedAt: null },
    }),
  ]);
  return { chatbots, documents, pages };
}

export async function assertResourceLimit(
  userId: string,
  kind: 'chatbots' | 'documents' | 'pages',
  extra = 1,
): Promise<void> {
  const entitlement = await requireEntitlement(userId);
  const counts = await countOwnedResources(userId);
  if (counts[kind] + extra > entitlement.limits[kind]) {
    throw new ForbiddenError(`Your plan limit for ${kind} has been reached. Please upgrade your plan.`);
  }
}

export async function getGracePeriodDays(): Promise<number> {
  const setting = await prisma.adminSetting.findUnique({ where: { key: 'subscription.gracePeriodDays' } });
  if (!setting) return env.gracePeriodDays;
  const value = setting.value;
  if (typeof value === 'number') return value;
  if (value && typeof value === 'object' && 'days' in value && typeof value.days === 'number') return value.days;
  return env.gracePeriodDays;
}
