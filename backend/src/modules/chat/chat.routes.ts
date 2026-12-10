import { Router } from 'express';
import { z } from 'zod';
import { chatLimiter } from '../../middleware/rateLimit';
import { validateBody } from '../../middleware/validate';
import { asyncHandler } from '../../utils/async';
import { sendSuccess } from '../../utils/response';
import { ForbiddenError } from '../../utils/errors';
import { getPublicConfig, isDomainAllowed } from '../chatbots/chatbot.service';
import { chatMessageSchema, handoffSchema, sessionIdSchema } from './chat.validation';
import { handleChatMessage, listExpertMessages, requestHandoff, requestHost, sendLiveMessage } from './chat.service';

export const chatRouter = Router();

chatRouter.get(
  '/config/:chatbotId',
  asyncHandler(async (req, res) => {
    const bot = await getPublicConfig(req.params.chatbotId);
    if (!(await isDomainAllowed(req.params.chatbotId, requestHost({ origin: req.headers.origin, referer: req.headers.referer })))) {
      throw new ForbiddenError('This chatbot is not authorized on this domain');
    }
    res.set('Cache-Control', 'no-store');
    sendSuccess(res, bot);
  }),
);

chatRouter.post(
  '/message',
  chatLimiter,
  validateBody(chatMessageSchema),
  asyncHandler(async (req, res) => {
    const response = await handleChatMessage(req.body, {
      origin: req.headers.origin,
      referer: req.headers.referer,
    });
    sendSuccess(res, response);
  }),
);

/** During handoff, use website knowledge first and forward unanswered questions. */
chatRouter.post(
  '/live-message',
  chatLimiter,
  validateBody(chatMessageSchema),
  asyncHandler(async (req, res) => {
    const response = await sendLiveMessage(req.body, {
      origin: req.headers.origin,
      referer: req.headers.referer,
    });
    sendSuccess(res, response);
  }),
);

chatRouter.post(
  '/handoff',
  chatLimiter,
  validateBody(handoffSchema),
  asyncHandler(async (req, res) => {
    const response = await requestHandoff(req.body, {
      origin: req.headers.origin,
      referer: req.headers.referer,
    });
    sendSuccess(res, response);
  }),
);

chatRouter.get(
  '/messages',
  asyncHandler(async (req, res) => {
    const { chatbotId, after: afterId } = z.object({
      chatbotId: z.string().min(4).max(32).regex(/^[A-Z0-9_]+$/),
      after: z.string().uuid().optional(),
    }).parse(req.query);
    const sessionId = sessionIdSchema.parse(req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]);
    const includeHistory = req.query.history === '1' || req.query.history === 'true';
    res.set('Cache-Control', 'no-store');
    sendSuccess(
      res,
      await listExpertMessages(chatbotId, sessionId, afterId, {
        includeHistory,
        requestMeta: { origin: req.headers.origin, referer: req.headers.referer },
      }),
    );
  }),
);
