import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  subscription: {
    id: 'sub-1',
    userId: 'user-a',
    razorpaySubscriptionId: 'sub_razorpay_1',
    status: 'pending',
    gracePeriodEndsAt: null,
  } as Record<string, any>,
  payments: [] as Record<string, any>[],
}));

vi.mock('../src/config/database', () => ({
  prisma: {
    subscription: {
      findFirst: async () => ({ ...state.subscription }),
      findUnique: async () => ({ ...state.subscription }),
      update: async ({ data }: any) => {
        Object.assign(state.subscription, data);
        return { ...state.subscription };
      },
      updateMany: async () => ({ count: 1 }),
    },
    chatbot: { updateMany: async () => ({ count: 1 }) },
    adminSetting: { findUnique: async () => null },
    payment: {
      findUnique: async ({ where }: any) => state.payments.find((p) => p.razorpayPaymentId === where.razorpayPaymentId) ?? null,
      findMany: async () => state.payments.slice(-1),
      create: async ({ data }: any) => {
        const payment = { id: `pay-${state.payments.length + 1}`, ...data };
        state.payments.push(payment);
        return payment;
      },
    },
  },
}));

import { processWebhookEvent } from '../src/modules/subscriptions/subscription.service';

const subscriptionEntity = {
  id: 'sub_razorpay_1',
  status: 'active',
  current_start: Math.floor(Date.now() / 1000),
  current_end: Math.floor(Date.now() / 1000) + 2_592_000,
};

describe('Razorpay webhook state transitions', () => {
  beforeEach(() => {
    state.subscription.status = 'pending';
    state.subscription.gracePeriodEndsAt = null;
    state.payments.length = 0;
  });

  it('activates a subscription after a charged event and records the payment', async () => {
    await processWebhookEvent({
      event: 'subscription.charged',
      payload: {
        subscription: { entity: subscriptionEntity },
        payment: { entity: { id: 'pay_razorpay_1', amount: 149900, currency: 'INR', status: 'captured' } },
      },
    });
    expect(state.subscription.status).toBe('active');
    expect(state.subscription.currentPeriodEnd).toBeInstanceOf(Date);
    expect(state.payments).toHaveLength(1);
    expect(state.payments[0].status).toBe('captured');
    expect(state.payments[0].invoiceNumber).toMatch(/^INV-/);
  });

  it('enters past_due with a grace period on failed payment without double-extending it', async () => {
    await processWebhookEvent({
      event: 'payment.failed',
      payload: { payment: { entity: { id: 'pay_fail_1', subscription_id: 'sub_razorpay_1', error_description: 'insufficient funds' } } },
    });
    expect(state.subscription.status).toBe('past_due');
    const firstGrace = state.subscription.gracePeriodEndsAt;
    expect(firstGrace!.getTime()).toBeGreaterThan(Date.now());

    await processWebhookEvent({
      event: 'payment.failed',
      payload: { payment: { entity: { id: 'pay_fail_2', subscription_id: 'sub_razorpay_1' } } },
    });
    expect(state.subscription.gracePeriodEndsAt).toEqual(firstGrace);
  });

  it('cancels the subscription on cancellation event', async () => {
    await processWebhookEvent({
      event: 'subscription.cancelled',
      payload: { subscription: { entity: { ...subscriptionEntity, status: 'cancelled' } } },
    });
    expect(state.subscription.status).toBe('cancelled');
    expect(state.subscription.cancelledAt).toBeInstanceOf(Date);
  });

  it('ignores events for subscriptions that are not known locally', async () => {
    const before = { ...state.subscription };
    await processWebhookEvent({ event: 'payment.captured', payload: {} });
    expect(state.subscription).toEqual(before);
  });
});
