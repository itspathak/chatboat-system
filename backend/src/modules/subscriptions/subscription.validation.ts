import { z } from 'zod';

export const checkoutSchema = z.object({
  planId: z.string().uuid(),
  isUpgrade: z.boolean().default(false),
});

export const verifyPaymentSchema = z.object({
  subscriptionId: z.string().min(4),
  paymentId: z.string().min(4),
  signature: z.string().min(10),
});
