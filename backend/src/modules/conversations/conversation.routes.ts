import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { authenticate, requireCustomer } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { asyncHandler } from '../../utils/async';
import { sendSuccess, parsePagination } from '../../utils/response';
import { prisma } from '../../config/database';
import { isAdminScope } from '../../middleware/scope';
import { findOwnedChatbot } from '../chatbots/chatbot.service';
import { nextExpertMessageDate } from '../chat/chat.service';
import { BadRequestError, NotFoundError } from '../../utils/errors';

const replySchema = z.object({ message: z.string().trim().min(1).max(4000) });
const sessionSchema = z.object({
  chatbotId: z.string().min(1),
  sessionId: z.string().min(6).max(64),
});
const sessionReplySchema = sessionSchema.extend({ message: replySchema.shape.message });
const conversationTypeSchema = z.enum(['ai', 'expert']);

/** The dashboard inbox is expert-only by default. AI analytics uses an explicit filter. */
function requestedConversationType(req: { query: Record<string, unknown> }): 'ai' | 'expert' | undefined {
  const raw = typeof req.query.conversationType === 'string'
    ? req.query.conversationType
    : typeof req.query.type === 'string'
      ? req.query.type
      : 'expert';
  if (raw === 'all') return undefined;
  return conversationTypeSchema.parse(raw);
}

export const conversationRouter = Router();
conversationRouter.use(authenticate, requireCustomer);

conversationRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
    const chatbotId = typeof req.query.chatbotId === 'string' ? req.query.chatbotId : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const statuses = typeof req.query.status === 'string'
      ? req.query.status.split(',').map((item) => item.trim()).filter(Boolean)
      : [];
    const conversationType = requestedConversationType(req);
    if (chatbotId) await findOwnedChatbot(req.user!.id, chatbotId);

    const where = {
      chatbot: { deletedAt: null, ...(isAdminScope() ? {} : { ownerId: req.user!.id }) },
      ...(chatbotId ? { chatbotId } : {}),
      ...(conversationType ? { conversationType } : {}),
      ...(statuses.length ? { status: { in: statuses } } : {}),
      ...(search
        ? {
            OR: [
              { visitorEmail: { contains: search } },
              { visitorSessionId: { contains: search } },
              { messages: { some: { content: { contains: search } } } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.conversation.findMany({
        where,
        orderBy: [{ lastMessageAt: 'desc' }, { id: 'asc' }],
        skip,
        take: limit,
        include: {
          chatbot: { select: { id: true, name: true, owner: { select: { email: true } } } },
          _count: { select: { messages: true } },
          messages: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 1 },
        },
      }),
      prisma.conversation.count({ where }),
    ]);
    sendSuccess(res, items, { page, limit, total });
  }),
);

/** Clear every human/expert conversation for one chatbot. AI Q&A history is untouched. */
conversationRouter.delete(
  '/clear',
  asyncHandler(async (req, res) => {
    const chatbotId = typeof req.query.chatbotId === 'string' ? req.query.chatbotId : '';
    if (!chatbotId) throw new BadRequestError('chatbotId is required');
    await findOwnedChatbot(req.user!.id, chatbotId);
    const result = await prisma.conversation.deleteMany({
      where: { chatbotId, conversationType: 'expert', chatbot: { deletedAt: null } },
    });
    sendSuccess(res, { deleted: result.count });
  }),
);

async function existingExpertSession(userId: string, input: z.infer<typeof sessionSchema>) {
  await findOwnedChatbot(userId, input.chatbotId);
  const conversation = await prisma.conversation.findUnique({
    where: {
      chatbotId_visitorSessionId_conversationType: {
        chatbotId: input.chatbotId,
        visitorSessionId: input.sessionId,
        conversationType: 'expert',
      },
    },
    include: { messages: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] } },
  });
  if (!conversation) throw new NotFoundError('Expert conversation not found');
  return conversation;
}

async function saveExpertReply(conversationId: string, content: string) {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
      select: { lastMessageAt: true },
    });
    const message = await tx.message.create({
      data: { conversationId, createdAt: nextExpertMessageDate(locked.lastMessageAt), role: 'assistant', content, sources: { expert: true } as Prisma.InputJsonValue },
    });
    await tx.conversation.update({
      where: { id: conversationId },
      data: { status: 'in_progress', lastMessageAt: message.createdAt, messageCount: { increment: 1 } },
    });
    return message;
  });
}

conversationRouter.get(
  '/by-session',
  asyncHandler(async (req, res) => {
    sendSuccess(res, await existingExpertSession(req.user!.id, sessionSchema.parse(req.query)));
  }),
);

conversationRouter.post(
  '/by-session/reply',
  validateBody(sessionReplySchema),
  asyncHandler(async (req, res) => {
    const conversation = await existingExpertSession(req.user!.id, req.body);
    sendSuccess(res, await saveExpertReply(conversation.id, req.body.message), undefined, 201);
  }),
);

conversationRouter.get(
  '/:conversationId',
  asyncHandler(async (req, res) => {
    const conversation = await prisma.conversation.findFirst({
      where: { id: req.params.conversationId, chatbot: { deletedAt: null, ...(isAdminScope() ? {} : { ownerId: req.user!.id }) } },
      include: {
        chatbot: { select: { id: true, name: true } },
        messages: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
      },
    });
    if (!conversation) throw new NotFoundError('Conversation not found');
    sendSuccess(res, conversation);
  }),
);

conversationRouter.post(
  '/:conversationId/reply',
  validateBody(replySchema),
  asyncHandler(async (req, res) => {
    const conversation = await prisma.conversation.findFirst({
      where: {
        id: req.params.conversationId,
        conversationType: 'expert',
        chatbot: { deletedAt: null, ...(isAdminScope() ? {} : { ownerId: req.user!.id }) },
      },
      select: { id: true },
    });
    // AI conversations are read-only history; only expert sessions accept expert replies.
    if (!conversation) throw new NotFoundError('Expert conversation not found');

    sendSuccess(res, await saveExpertReply(conversation.id, req.body.message), undefined, 201);
  }),
);

conversationRouter.delete(
  '/:conversationId',
  asyncHandler(async (req, res) => {
    const conversation = await prisma.conversation.findFirst({
      where: { id: req.params.conversationId, chatbot: isAdminScope() ? {} : { ownerId: req.user!.id } },
      select: { id: true },
    });
    if (!conversation) throw new NotFoundError('Conversation not found');
    await prisma.conversation.delete({ where: { id: conversation.id } });
    sendSuccess(res, { deleted: true });
  }),
);
