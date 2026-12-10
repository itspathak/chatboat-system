import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { env } from '../../config/env';
import { ServiceUnavailableError } from '../../utils/errors';

let instance: InstanceType<typeof Razorpay> | null = null;

function client(): InstanceType<typeof Razorpay> {
  if (!env.razorpayKeyId || !env.razorpayKeySecret) {
    throw new ServiceUnavailableError('Payments are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');
  }
  if (!instance) instance = new Razorpay({ key_id: env.razorpayKeyId, key_secret: env.razorpayKeySecret });
  return instance;
}

export interface RazorpaySubscription {
  id: string;
  status: string;
  current_start?: number;
  current_end?: number;
  next_charge_at?: number;
  short_url?: string;
  notes?: Record<string, string>;
}

export async function createRazorpaySubscription(params: {
  planId: string;
  userId: string;
  quantity?: number;
}): Promise<RazorpaySubscription> {
  return client().subscriptions.create({
    plan_id: params.planId,
    customer_notify: 1,
    total_count: 120,
    quantity: params.quantity ?? 1,
    notes: { userId: params.userId },
  }) as Promise<RazorpaySubscription>;
}

export async function fetchRazorpaySubscription(id: string): Promise<RazorpaySubscription> {
  return client().subscriptions.fetch(id) as Promise<RazorpaySubscription>;
}

export async function cancelRazorpaySubscription(id: string): Promise<unknown> {
  return client().subscriptions.cancel(id);
}

export async function createRazorpayPlan(params: {
  name: string;
  amount: number;
  currency: string;
  interval: number;
  period: 'monthly' | 'yearly';
  description: string;
}): Promise<{ id: string }> {
  return client().plans.create({
    period: params.period,
    interval: params.interval,
    item: {
      name: params.name,
      amount: Math.round(params.amount * 100),
      currency: params.currency,
      description: params.description,
    },
  }) as Promise<{ id: string }>;
}

export function verifyPaymentSignature(subscriptionId: string, paymentId: string, signature: string): boolean {
  if (!env.razorpayKeySecret) return false;
  const expected = crypto
    .createHmac('sha256', env.razorpayKeySecret)
    .update(`${subscriptionId}|${paymentId}`)
    .digest('hex');
  const actual = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  return actual.length === expectedBuffer.length && crypto.timingSafeEqual(actual, expectedBuffer);
}

export function verifyWebhookSignature(rawBody: string, signature: string): boolean {
  if (!env.razorpayWebhookSecret || !signature) return false;
  const expected = crypto.createHmac('sha256', env.razorpayWebhookSecret).update(rawBody).digest('hex');
  const actual = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  return actual.length === expectedBuffer.length && crypto.timingSafeEqual(actual, expectedBuffer);
}
