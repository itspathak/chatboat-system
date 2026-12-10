import { z } from 'zod';

const decimal = z.number().nonnegative();

export const productSchema = z.object({
  name: z.string().min(2).max(191),
  slug: z.string().min(2).max(191).regex(/^[a-z0-9-]+$/),
  description: z.string().min(1).max(5000),
  systemPrompt: z.string().min(1).max(12000),
  monthlyPrice: decimal,
  yearlyPrice: decimal,
  currency: z.string().length(3).default('INR'),
  messageLimit: z.number().int().positive(),
  tokenLimit: z.number().int().positive(),
  documentLimit: z.number().int().positive(),
  websitePageLimit: z.number().int().positive(),
  maxChatbots: z.number().int().positive().default(1),
  defaultModel: z.string().max(100).default('gpt-4o-mini'),
  defaultEmbeddingModel: z.string().max(100).default('text-embedding-3-small'),
  features: z.array(z.string()).default([]),
  appearance: z.record(z.unknown()).default({}),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

export const planSchema = z.object({
  productId: z.string().uuid(),
  name: z.string().min(2).max(191),
  code: z.string().min(2).max(100).regex(/^[a-z0-9_-]+$/),
  billingCycle: z.enum(['MONTHLY', 'YEARLY']),
  price: decimal,
  currency: z.string().length(3).default('INR'),
  messageLimit: z.number().int().positive(),
  tokenLimit: z.number().int().positive(),
  documentLimit: z.number().int().positive(),
  websitePageLimit: z.number().int().positive(),
  maxChatbots: z.number().int().positive().default(1),
  razorpayPlanId: z.string().max(100).optional().nullable(),
  trialDays: z.number().int().nonnegative().default(0),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});
