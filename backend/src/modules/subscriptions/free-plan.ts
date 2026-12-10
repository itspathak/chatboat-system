import { PrismaClient } from '@prisma/client';
import { prisma } from '../../config/database';

export const FREE_PLAN_CODE = 'free-access-monthly';

type Db = Pick<PrismaClient, 'subscriptionPlan' | 'subscription'>;

/**
 * Local/demo entitlement. It creates a real Subscription row linked to the seeded free plan,
 * but never creates a Payment row and never talks to Razorpay. Production registration must
 * not call this.
 */
export async function ensureFreeSubscription(userId: string, db: Db = prisma): Promise<void> {
  const plan = await db.subscriptionPlan.findUnique({ where: { code: FREE_PLAN_CODE } });
  if (!plan) return;

  const active = await db.subscription.findFirst({
    where: { userId, planId: plan.id, status: { in: ['active', 'past_due'] } },
  });
  if (active) return;

  const now = new Date();
  const periodEnd = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
  await db.subscription.create({
    data: {
      userId,
      planId: plan.id,
      status: 'active',
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
      nextBillingAt: periodEnd,
    },
  });
}
