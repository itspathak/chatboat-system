import { Router } from 'express';
import { authenticate, requireCustomer } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { asyncHandler } from '../../utils/async';
import { sendSuccess } from '../../utils/response';
import { createChatbotSchema, domainSchema, updateChatbotSchema } from './chatbot.validation';
import { trainFromDomain } from '../knowledge/domain-training';
import * as service from './chatbot.service';

export const chatbotRouter = Router();
chatbotRouter.use(authenticate, requireCustomer);

chatbotRouter.get(
  '/',
  asyncHandler(async (req, res) => sendSuccess(res, await service.listChatbots(req.user!.id))),
);

chatbotRouter.get(
  '/stats/overview',
  asyncHandler(async (req, res) => sendSuccess(res, await service.getDashboardStats(req.user!.id))),
);

chatbotRouter.post(
  '/',
  validateBody(createChatbotSchema),
  asyncHandler(async (req, res) => {
    const bot = await service.createChatbot(req.user!.id, req.body);
    sendSuccess(res, bot, undefined, 201);
  }),
);

chatbotRouter.get(
  '/:chatbotId',
  asyncHandler(async (req, res) => sendSuccess(res, await service.getChatbot(req.user!.id, req.params.chatbotId))),
);

chatbotRouter.put(
  '/:chatbotId',
  validateBody(updateChatbotSchema),
  asyncHandler(async (req, res) =>
    sendSuccess(res, await service.updateChatbot(req.user!.id, req.params.chatbotId, req.body)),
  ),
);

chatbotRouter.delete(
  '/:chatbotId',
  asyncHandler(async (req, res) => {
    await service.deleteChatbot(req.user!.id, req.params.chatbotId);
    sendSuccess(res, { deleted: true });
  }),
);

chatbotRouter.get(
  '/:chatbotId/domains',
  asyncHandler(async (req, res) => sendSuccess(res, await service.listDomains(req.user!.id, req.params.chatbotId))),
);

chatbotRouter.post(
  '/:chatbotId/domains',
  validateBody(domainSchema),
  asyncHandler(async (req, res) => {
    const domain = await service.addDomain(req.user!.id, req.params.chatbotId, req.body.domain);
    sendSuccess(res, domain, undefined, 201);
  }),
);

chatbotRouter.post(
  '/:chatbotId/domains/:domainId/verify',
  asyncHandler(async (req, res) => {
    const domain = await service.verifyDomain(
      req.user!.id,
      req.params.chatbotId,
      req.params.domainId,
      req.body?.token,
    );
    // Crawl only verified domains. This also backfills knowledge for domains that
    // were verified before the crawler was connected to the verify flow.
    trainFromDomain(req.user!.id, req.params.chatbotId, domain.domain);
    sendSuccess(res, domain);
  }),
);

chatbotRouter.delete(
  '/:chatbotId/domains/:domainId',
  asyncHandler(async (req, res) => {
    await service.deleteDomain(req.user!.id, req.params.chatbotId, req.params.domainId);
    sendSuccess(res, { deleted: true });
  }),
);
