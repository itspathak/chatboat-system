import dns from 'node:dns/promises';
import { Prisma, type Chatbot } from '@prisma/client';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { isAdminScope } from '../../middleware/scope';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../utils/errors';
import { generateChatbotId, randomToken } from '../../utils/crypto';
import { assertResourceLimit, getEntitlement } from '../subscriptions/entitlements';
import { getProduct } from '../products/product.service';
import { normalizeDomainInput, type CreateChatbotInput, type UpdateChatbotInput } from './chatbot.validation';

const DEFAULT_APPEARANCE: Record<string, unknown> = {
  primaryColor: '#4f46e5',
  position: 'bottom-right',
  buttonText: 'Chat with us',
  headerText: 'Chat',
  icon: 'MessageCircle',
  avatar: '',
  initialSuggestions: [],
  fontFamily: 'inherit',
};

/** Single source of truth for tenant isolation: every customer-scoped bot lookup goes through here. */
export async function findOwnedChatbot(userId: string, chatbotId: string): Promise<Chatbot> {
  const chatbot = await prisma.chatbot.findFirst({
    where: { id: chatbotId, deletedAt: null, ...(isAdminScope() ? {} : { ownerId: userId }) },
  });
  if (!chatbot) throw new NotFoundError('Chatbot not found');
  return chatbot;
}

export async function listChatbots(userId: string) {
  return prisma.chatbot.findMany({
    where: { deletedAt: null, ...(isAdminScope() ? {} : { ownerId: userId }) },
    orderBy: { createdAt: 'desc' },
    include: {
      business: { select: { id: true, name: true, category: true } },
      product: { select: { id: true, name: true, slug: true } },
      _count: { select: { conversations: true, domains: true } },
    },
  });
}

export async function getChatbot(userId: string, chatbotId: string) {
  const bot = await findOwnedChatbot(userId, chatbotId);
  return {
    ...bot,
    business: await prisma.business.findFirst({
      where: { id: bot.businessId, deletedAt: null, ...(isAdminScope() ? {} : { ownerId: userId }) },
      select: { id: true, name: true, category: true },
    }),
    knowledgeBaseId: bot.id
      ? (await prisma.knowledgeBase.findUnique({ where: { chatbotId: bot.id } }))?.id ?? null
      : null,
  };
}

async function uniqueBotId(): Promise<string> {
  for (let i = 0; i < 10; i += 1) {
    const id = generateChatbotId();
    const exists = await prisma.chatbot.findUnique({ where: { id } });
    if (!exists) return id;
  }
  throw new ConflictError('Unable to allocate a chatbot ID');
}

export async function createChatbot(userId: string, input: CreateChatbotInput) {
  await assertResourceLimit(userId, 'chatbots');
  const entitlement = await getEntitlement(userId);

  const business = await prisma.business.findFirst({
    where: { id: input.businessId, ownerId: userId, deletedAt: null },
    select: { id: true },
  });
  if (!business) throw new ForbiddenError('Business not found or not owned by you');

  const product = await getProduct(input.productId);
  if (!product.isActive) throw new ForbiddenError('This product is not available');

  const productAppearance = (product.appearance ?? {}) as Record<string, unknown>;
  const appearance = {
    ...DEFAULT_APPEARANCE,
    ...productAppearance,
    ...input.appearance,
    chatbotName: input.appearance?.chatbotName ?? input.name,
    welcomeMessage:
      input.appearance?.welcomeMessage ??
      input.welcomeMessage ??
      productAppearance.welcomeMessage ??
      `Hello! I'm ${input.name}. How can I help you today?`,
    headerText: input.appearance?.headerText ?? input.name,
  };
  const aiConfig = {
    model: product.defaultModel,
    embeddingModel: product.defaultEmbeddingModel,
    temperature: 0.3,
    maxTokens: 800,
    ...input.aiConfig,
  };

  const chatbot = await prisma.chatbot.create({
    data: {
      id: await uniqueBotId(),
      ownerId: userId,
      businessId: business.id,
      productId: product.id,
      subscriptionId: entitlement?.subscriptionId ?? null,
      name: input.name,
      status: 'DRAFT',
      welcomeMessage: appearance.welcomeMessage as string,
      systemPromptOverride: input.systemPromptOverride ?? null,
      customInstructions: input.customInstructions ?? null,
      appearance: appearance as Prisma.InputJsonValue,
      aiConfig: aiConfig as Prisma.InputJsonValue,
      knowledgeBase: { create: {} },
      ...(input.domain
        ? {
            domains: {
              create: { domain: normalizeDomainInput(input.domain), verified: false, verificationToken: randomToken(24) },
            },
          }
        : {}),
    },
  });
  return chatbot;
}

export async function updateChatbot(userId: string, chatbotId: string, input: UpdateChatbotInput) {
  const bot = await findOwnedChatbot(userId, chatbotId);
  const data: Prisma.ChatbotUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.welcomeMessage !== undefined) data.welcomeMessage = input.welcomeMessage;
  if (input.systemPromptOverride !== undefined) data.systemPromptOverride = input.systemPromptOverride;
  if (input.customInstructions !== undefined) data.customInstructions = input.customInstructions;
  if (input.status !== undefined) {
    if (input.status === 'ACTIVE') await getEntitlement(userId).then((e) => {
      if (!e?.usable) throw new ForbiddenError('An active subscription is required to activate a chatbot');
    });
    data.status = input.status;
  }
  if (input.appearance !== undefined) {
    data.appearance = { ...((bot.appearance ?? {}) as object), ...input.appearance } as Prisma.InputJsonValue;
    if (input.appearance.welcomeMessage) data.welcomeMessage = input.appearance.welcomeMessage;
  }
  if (input.aiConfig !== undefined) {
    data.aiConfig = { ...((bot.aiConfig ?? {}) as object), ...input.aiConfig } as Prisma.InputJsonValue;
  }
  return prisma.chatbot.update({ where: { id: bot.id }, data });
}

export async function deleteChatbot(userId: string, chatbotId: string): Promise<void> {
  await findOwnedChatbot(userId, chatbotId);
  await prisma.chatbot.update({ where: { id: chatbotId }, data: { deletedAt: new Date(), status: 'SUSPENDED' } });
}

/** Public, minimal configuration consumed by the widget. Never includes prompts, keys or secrets. */
export async function getPublicConfig(chatbotId: string) {
  const bot = await prisma.chatbot.findFirst({
    where: { id: chatbotId, deletedAt: null, status: 'ACTIVE' },
    select: { id: true, name: true, appearance: true, welcomeMessage: true },
  });
  if (!bot) throw new NotFoundError('Chatbot is not available');
  return {
    id: bot.id,
    name: bot.name,
    welcomeMessage: bot.welcomeMessage,
    appearance: bot.appearance,
  };
}

export async function listDomains(userId: string, chatbotId: string) {
  await findOwnedChatbot(userId, chatbotId);
  return prisma.websiteDomain.findMany({
    where: { chatbotId, deletedAt: null },
    orderBy: { createdAt: 'desc' },
    select: { id: true, domain: true, verified: true, verifiedAt: true, verificationToken: true, createdAt: true },
  });
}

export async function addDomain(userId: string, chatbotId: string, rawDomain: string) {
  await findOwnedChatbot(userId, chatbotId);
  const domain = normalizeDomainInput(rawDomain);
  if (!domain) throw new BadRequestError('Enter a valid domain');

  // The unique key covers soft-deleted rows too, so revive the old row instead of inserting a duplicate.
  const existing = await prisma.websiteDomain.findFirst({ where: { chatbotId, domain } });
  if (existing && !existing.deletedAt) throw new ConflictError('Domain already added');
  if (existing) {
    return prisma.websiteDomain.update({
      where: { id: existing.id },
      data: {
        deletedAt: null,
        verified: false,
        verifiedAt: null,
        verificationToken: randomToken(24),
      },
    });
  }

  return prisma.websiteDomain.create({
    data: { chatbotId, domain, verificationToken: randomToken(24) },
  });
}

export async function verifyDomain(userId: string, chatbotId: string, domainId: string, token?: string) {
  const bot = await findOwnedChatbot(userId, chatbotId);
  const domain = await prisma.websiteDomain.findFirst({ where: { id: domainId, chatbotId: bot.id, deletedAt: null } });
  if (!domain || !domain.verificationToken) throw new NotFoundError('Domain not found');

  let dnsVerified = false;
  try {
    const records = await dns.resolveTxt(`_chatbot-saas.${normalizeDomainInput(domain.domain)}`);
    dnsVerified = records.flat().some((record) => record === `chatbot-saas=${domain.verificationToken}`);
  } catch {
    // DNS is unavailable for localhost/private hosts; other checks below still apply.
  }

  const tokenVerified = Boolean(token && token.trim() === domain.verificationToken);
  const localDevelopment = !env.isProduction && !env.isTest && env.mailProvider === 'console';
  const verified = dnsVerified || (!env.isProduction && (tokenVerified || localDevelopment));

  if (!verified) {
    throw new ForbiddenError(
      'Could not verify this domain. Publish the DNS TXT record shown in the Installation tab and try again.',
    );
  }
  if (localDevelopment && !dnsVerified && !tokenVerified) {
    logger.info({ domainId, domain: domain.domain }, 'Domain verified in local development mode');
  }

  return prisma.websiteDomain.update({
    where: { id: domain.id },
    data: { verified: true, verifiedAt: new Date() },
  });
}

export async function deleteDomain(userId: string, chatbotId: string, domainId: string): Promise<void> {
  const bot = await findOwnedChatbot(userId, chatbotId);
  const domain = await prisma.websiteDomain.findFirst({ where: { id: domainId, chatbotId: bot.id } });
  if (!domain) throw new NotFoundError('Domain not found');
  await prisma.websiteDomain.update({ where: { id: domain.id }, data: { deletedAt: new Date() } });
}

export function canonicalHost(value?: string): string {
  return (value ?? '')
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/^([^:]+):\d+$/, '$1')
    .replace(/^www\./, '')
    .replace(/\.$/, '');
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

export async function getVerifiedWebsiteHosts(chatbotId: string): Promise<string[]> {
  const domains = await prisma.websiteDomain.findMany({
    where: { chatbotId, verified: true, deletedAt: null },
    select: { domain: true },
  });
  return [...new Set(domains.map(({ domain }) => normalizeDomainInput(domain)))]
    .filter((host) => host.includes('.') && !LOCAL_HOSTS.has(host));
}

export async function isDomainAllowed(chatbotId: string, requestHostname?: string): Promise<boolean> {
  // Local/free-access mode is for trying the widget on any HTML page, so don't block hosts here.
  if (!env.isProduction && !env.isTest && env.mailProvider === 'console') return true;

  const domains = await prisma.websiteDomain.findMany({
    where: { chatbotId, verified: true, deletedAt: null },
    select: { domain: true },
  });
  if (domains.length === 0) return !env.isProduction;
  const host = canonicalHost(requestHostname);
  if (!host) return false;
  return domains.some((entry) => {
    const allowed = normalizeDomainInput(entry.domain);
    return allowed === host || (LOCAL_HOSTS.has(allowed) && LOCAL_HOSTS.has(host));
  });
}

export async function getDashboardStats(userId: string) {
  const admin = isAdminScope();
  const ownerFilter = admin ? {} : { ownerId: userId };
  const botFilter = admin ? {} : { chatbot: { ownerId: userId } };
  const [bots, activeBots, conversations, messages, usage, entitlement] = await Promise.all([
    prisma.chatbot.count({ where: { ...ownerFilter, deletedAt: null } }),
    prisma.chatbot.count({ where: { ...ownerFilter, status: 'ACTIVE', deletedAt: null } }),
    prisma.conversation.count({ where: botFilter }),
    prisma.message.count({ where: { conversation: botFilter } }),
    prisma.usageRecord.findMany({ where: { ...(admin ? {} : { userId }), periodStart: { gte: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)) } } }),
    getEntitlement(userId),
  ]);
  const usedMessages = usage.reduce((sum, u) => sum + u.messages, 0);
  return {
    chatbots: bots,
    activeChatbots: activeBots,
    conversations,
    messages,
    remainingMessages: entitlement ? Math.max(0, entitlement.limits.messages - usedMessages) : 0,
    subscription: entitlement
      ? { status: entitlement.status, planName: entitlement.planName, currentPeriodEnd: entitlement.currentPeriodEnd, usable: entitlement.usable }
      : null,
  };
}
