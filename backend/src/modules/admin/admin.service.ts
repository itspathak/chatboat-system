import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { ForbiddenError, NotFoundError } from '../../utils/errors';
import { monthStart } from '../subscriptions/entitlements';

export async function getOverview() {
  const [
    customers,
    activeSubscriptions,
    payments,
    chatbots,
    conversations,
    usage,
    suspendedUsers,
  ] = await Promise.all([
    prisma.user.count({ where: { role: 'CUSTOMER', deletedAt: null } }),
    prisma.subscription.count({ where: { status: 'active' } }),
    prisma.payment.findMany({ where: { status: 'captured' }, select: { amount: true, currency: true, paidAt: true } }),
    prisma.chatbot.count({ where: { deletedAt: null } }),
    prisma.conversation.count(),
    prisma.usageRecord.aggregate({
      _sum: { tokensIn: true, tokensOut: true, messages: true, estimatedCost: true },
    }),
    prisma.user.count({ where: { status: 'SUSPENDED', deletedAt: null } }),
  ]);
  const month = monthStart();
  const mrr = payments
    .filter((payment) => payment.paidAt && payment.paidAt >= month)
    .reduce((sum, payment) => sum + Number(payment.amount), 0);
  const totalRevenue = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
  const failedPayments = await prisma.payment.count({ where: { status: 'failed' } });
  return {
    customers,
    activeSubscriptions,
    chatbots,
    conversations,
    suspendedUsers,
    failedPayments,
    monthlyRecurringRevenue: mrr,
    totalRevenue,
    ai: {
      messages: usage._sum.messages ?? 0,
      tokens: (usage._sum.tokensIn ?? 0) + (usage._sum.tokensOut ?? 0),
      estimatedCost: Number(usage._sum.estimatedCost ?? 0),
    },
  };
}

export async function listUsers() {
  return prisma.user.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      emailVerifiedAt: true,
      createdAt: true,
      _count: { select: { chatbots: true, subscriptions: true } },
    },
    take: 500,
  });
}

export async function setUserStatus(userId: string, status: 'ACTIVE' | 'SUSPENDED') {
  const user = await prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
  if (!user) throw new NotFoundError('User not found');
  if (user.role === 'SUPER_ADMIN' && status === 'SUSPENDED') throw new ForbiddenError('Cannot suspend another admin');
  await prisma.user.update({ where: { id: userId }, data: { status } });
  if (status === 'SUSPENDED') {
    await prisma.chatbot.updateMany({ where: { ownerId: userId }, data: { status: 'SUSPENDED' } });
    await prisma.subscription.updateMany({ where: { userId }, data: { status: 'suspended' } });
  }
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, status: true },
  });
}

export async function deleteUser(userId: string): Promise<void> {
  const user = await prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
  if (!user) throw new NotFoundError('User not found');
  if (user.role === 'SUPER_ADMIN') throw new ForbiddenError('Cannot delete an admin');
  await prisma.user.update({ where: { id: userId }, data: { deletedAt: new Date(), status: 'SUSPENDED' } });
  await prisma.chatbot.updateMany({ where: { ownerId: userId }, data: { status: 'SUSPENDED' } });
}

export async function listBusinesses() {
  return prisma.business.findMany({
    where: { deletedAt: null },
    include: { owner: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });
}

export async function deleteBusiness(businessId: string): Promise<void> {
  const business = await prisma.business.findFirst({ where: { id: businessId, deletedAt: null } });
  if (!business) throw new NotFoundError('Business not found');
  await prisma.business.update({ where: { id: businessId }, data: { deletedAt: new Date() } });
}

export async function listChatbots() {
  return prisma.chatbot.findMany({
    where: { deletedAt: null },
    include: {
      owner: { select: { id: true, name: true, email: true } },
      business: { select: { id: true, name: true } },
      product: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });
}

export async function setChatbotStatus(chatbotId: string, status: 'ACTIVE' | 'SUSPENDED') {
  const bot = await prisma.chatbot.findFirst({ where: { id: chatbotId, deletedAt: null } });
  if (!bot) throw new NotFoundError('Chatbot not found');
  return prisma.chatbot.update({ where: { id: chatbotId }, data: { status } });
}

export async function deleteChatbot(chatbotId: string): Promise<void> {
  const bot = await prisma.chatbot.findFirst({ where: { id: chatbotId, deletedAt: null } });
  if (!bot) throw new NotFoundError('Chatbot not found');
  await prisma.chatbot.update({ where: { id: chatbotId }, data: { deletedAt: new Date(), status: 'SUSPENDED' } });
}

export async function listAiUsage() {
  return prisma.usageRecord.findMany({
    orderBy: { updatedAt: 'desc' },
    take: 500,
    include: {
      user: { select: { id: true, name: true, email: true } },
      chatbot: { select: { id: true, name: true } },
    },
  });
}

export async function listConversations() {
  return prisma.conversation.findMany({
    orderBy: { createdAt: 'desc' },
    take: 500,
    include: { chatbot: { select: { id: true, name: true, owner: { select: { email: true } } } }, _count: { select: { messages: true } } },
  });
}

export async function listKnowledgeJobs() {
  return prisma.knowledgeSource.findMany({
    where: { deletedAt: null },
    orderBy: { updatedAt: 'desc' },
    take: 500,
    select: {
      id: true,
      name: true,
      type: true,
      status: true,
      chunkCount: true,
      errorMessage: true,
      retryCount: true,
      updatedAt: true,
      knowledgeBase: { select: { chatbotId: true, chatbot: { select: { name: true, owner: { select: { email: true } } } } } },
    },
  });
}

export async function listCrawlJobs() {
  return prisma.crawlJob.findMany({
    orderBy: { createdAt: 'desc' },
    take: 500,
    include: { chatbot: { select: { id: true, name: true, owner: { select: { email: true } } } } },
  });
}

export async function listSettings() {
  return prisma.adminSetting.findMany({ orderBy: { key: 'asc' } });
}

export async function upsertSetting(key: string, value: Prisma.InputJsonValue, description?: string) {
  return prisma.adminSetting.upsert({
    where: { key },
    create: { key, value, description },
    update: { value, ...(description !== undefined ? { description } : {}) },
  });
}

export async function listAiProviders() {
  return prisma.aiProviderConfig.findMany({ orderBy: { name: 'asc' } });
}

export async function upsertAiProvider(
  name: string,
  data: { provider?: string; chatModel?: string; embeddingModel?: string; costPerMillionInputTokens?: number; costPerMillionOutputTokens?: number; isActive?: boolean },
) {
  return prisma.aiProviderConfig.upsert({
    where: { name },
    create: {
      name,
      provider: data.provider ?? 'openai',
      chatModel: data.chatModel ?? 'gpt-4o-mini',
      embeddingModel: data.embeddingModel ?? 'text-embedding-3-small',
      costPerMillionInputTokens: data.costPerMillionInputTokens ?? 0,
      costPerMillionOutputTokens: data.costPerMillionOutputTokens ?? 0,
      isActive: data.isActive ?? true,
    },
    update: data as Prisma.AiProviderConfigUpdateInput,
  });
}
