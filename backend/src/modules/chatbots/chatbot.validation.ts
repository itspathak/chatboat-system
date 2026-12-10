import { z } from 'zod';

const appearance = z
  .object({
    chatbotName: z.string().max(100).optional(),
    welcomeMessage: z.string().max(1000).optional(),
    primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    position: z.enum(['bottom-right', 'bottom-left']).optional(),
    buttonText: z.string().max(100).optional(),
    headerText: z.string().max(100).optional(),
    icon: z.string().max(100).optional(),
    avatar: z.string().url().max(1024).optional().or(z.literal('')),
    initialSuggestions: z.array(z.string().max(200)).max(10).optional(),
    fontFamily: z.string().max(100).optional(),
  })
  .partial();

const HOSTNAME = /^(?=.{1,253}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|::1)$/i;

/** Accepts a hostname, a full URL, or a host:port value and stores only the hostname. */
export function normalizeDomainInput(value: string): string {
  let normalized = value.trim().toLowerCase();
  if (!normalized) return '';

  try {
    if (normalized.includes('://')) normalized = new URL(normalized).hostname;
    else if (/[/:]/.test(normalized)) normalized = new URL(`http://${normalized}`).hostname;
  } catch {
    // Leave the raw value in place so validation can report a helpful error.
  }

  return normalized
    .replace(/^\[/, '')
    .replace(/\]$/, '')
    .replace(/\.$/, '')
    .replace(/^www\./, '');
}

const domain = z
  .string()
  .min(1, 'Enter a domain')
  .max(255, 'Domain is too long')
  .transform(normalizeDomainInput)
  .refine((value) => HOSTNAME.test(value) || LOCAL_HOST.test(value), {
    message: 'Use a hostname like example.com or localhost',
  });

export const createChatbotSchema = z.object({
  businessId: z.string().uuid(),
  productId: z.string().uuid(),
  name: z.string().min(2).max(191),
  welcomeMessage: z.string().max(1000).optional(),
  systemPromptOverride: z.string().max(12000).optional(),
  customInstructions: z.string().max(8000).optional(),
  appearance: appearance.default({}),
  aiConfig: z
    .object({
      model: z.string().max(100).optional(),
      embeddingModel: z.string().max(100).optional(),
      temperature: z.number().min(0).max(2).optional(),
      maxTokens: z.number().int().positive().max(8000).optional(),
    })
    .default({}),
  domain: domain.optional(),
});

export const updateChatbotSchema = z.object({
  name: z.string().min(2).max(191).optional(),
  welcomeMessage: z.string().max(1000).optional(),
  systemPromptOverride: z.string().max(12000).nullable().optional(),
  customInstructions: z.string().max(8000).nullable().optional(),
  appearance: appearance.optional(),
  aiConfig: z.object({
    model: z.string().max(100).optional(),
    embeddingModel: z.string().max(100).optional(),
    temperature: z.number().min(0).max(2).optional(),
    maxTokens: z.number().int().positive().max(8000).optional(),
  }).optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'SUSPENDED']).optional(),
});

export const domainSchema = z.object({ domain });

export type CreateChatbotInput = z.infer<typeof createChatbotSchema>;
export type UpdateChatbotInput = z.infer<typeof updateChatbotSchema>;
