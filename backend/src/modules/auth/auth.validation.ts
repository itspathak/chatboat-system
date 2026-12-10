import { z } from 'zod';

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(191),
  password,
  name: z.string().min(2).max(191).trim(),
  businessName: z.string().min(2).max(191).trim().optional(),
  businessCategory: z.string().max(100).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(191),
  password: z.string().min(1),
});

export const tokenSchema = z.object({ token: z.string().min(10) });
export const refreshSchema = z.object({ refreshToken: z.string().min(10).optional() });
export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});
export const resetPasswordSchema = z.object({ token: z.string().min(10), password });

export type RegisterInput = z.infer<typeof registerSchema>;
