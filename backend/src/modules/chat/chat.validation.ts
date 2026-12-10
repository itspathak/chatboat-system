import { z } from 'zod';

export const sessionIdSchema = z.string().regex(/^visitor-[a-f0-9]{32}$/i, 'Invalid visitor session');

export const chatMessageSchema = z.object({
  chatbotId: z.string().min(4).max(32).regex(/^[A-Z0-9_]+$/),
  sessionId: sessionIdSchema,
  message: z.string().trim().min(1).max(4000),
  clientMessageId: z.string().uuid().optional(),
  pageUrl: z.string().url().max(1024).optional(),
  visitorName: z.string().max(191).optional(),
  visitorEmail: z.string().email().max(191).optional(),
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(4000) }))
    .max(10)
    .optional(),
});

export const handoffSchema = z.object({
  chatbotId: z.string().min(4).max(32).regex(/^[A-Z0-9_]+$/),
  sessionId: sessionIdSchema,
  message: z.string().max(4000).trim().optional(),
  visitorName: z.string().max(191).optional(),
  visitorEmail: z.string().email().max(191).optional(),
  pageUrl: z.string().url().max(1024).optional(),
});

export type ChatMessageInput = z.infer<typeof chatMessageSchema>;
export type HandoffInput = z.infer<typeof handoffSchema>;
