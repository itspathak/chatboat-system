import { z } from 'zod';

export const businessSchema = z.object({
  name: z.string().min(2).max(191).trim(),
  category: z.string().min(1).max(100).trim(),
  description: z.string().max(5000).optional().nullable(),
  websiteUrl: z.union([z.string().url().max(512), z.literal('')]).optional().nullable(),
  address: z.string().max(512).optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
  email: z.union([z.string().email(), z.literal('')]).optional().nullable(),
  openingHours: z.record(z.string()).optional().nullable(),
  services: z.array(z.string().max(191)).optional().nullable(),
  additionalInstructions: z.string().max(8000).optional().nullable(),
});

export type BusinessInput = z.infer<typeof businessSchema>;
