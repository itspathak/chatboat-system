import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireAdmin } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { asyncHandler } from '../../utils/async';
import { sendSuccess } from '../../utils/response';
import { adminListPayments, adminListSubscriptions } from '../subscriptions/subscription.service';
import {
  listAiProviders,
  listBusinesses,
  listChatbots,
  listConversations,
  listCrawlJobs,
  listKnowledgeJobs,
  listSettings,
  listUsers,
  deleteBusiness,
  deleteChatbot,
  deleteUser,
  getOverview,
  listAiUsage,
  setChatbotStatus,
  setUserStatus,
  upsertAiProvider,
  upsertSetting,
} from './admin.service';

const statusSchema = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) });
const settingSchema = z.object({ key: z.string().min(2).max(191), value: z.unknown(), description: z.string().max(512).optional() });
const providerSchema = z.object({
  name: z.string().min(2).max(100),
  provider: z.string().max(50).optional(),
  chatModel: z.string().max(100).optional(),
  embeddingModel: z.string().max(100).optional(),
  costPerMillionInputTokens: z.number().nonnegative().optional(),
  costPerMillionOutputTokens: z.number().nonnegative().optional(),
  isActive: z.boolean().optional(),
});

export const adminRouter = Router();
adminRouter.use(authenticate, requireAdmin);

adminRouter.get('/overview', asyncHandler(async (_req, res) => sendSuccess(res, await getOverview())));
adminRouter.get('/users', asyncHandler(async (_req, res) => sendSuccess(res, await listUsers())));
adminRouter.put('/users/:userId/status', validateBody(statusSchema), asyncHandler(async (req, res) =>
  sendSuccess(res, await setUserStatus(req.params.userId, req.body.status))));
adminRouter.delete('/users/:userId', asyncHandler(async (req, res) => {
  await deleteUser(req.params.userId);
  sendSuccess(res, { deleted: true });
}));

adminRouter.get('/businesses', asyncHandler(async (_req, res) => sendSuccess(res, await listBusinesses())));
adminRouter.delete('/businesses/:businessId', asyncHandler(async (req, res) => {
  await deleteBusiness(req.params.businessId);
  sendSuccess(res, { deleted: true });
}));
adminRouter.get('/chatbots', asyncHandler(async (_req, res) => sendSuccess(res, await listChatbots())));
adminRouter.put('/chatbots/:chatbotId/status', validateBody(statusSchema), asyncHandler(async (req, res) =>
  sendSuccess(res, await setChatbotStatus(req.params.chatbotId, req.body.status))));
adminRouter.delete('/chatbots/:chatbotId', asyncHandler(async (req, res) => {
  await deleteChatbot(req.params.chatbotId);
  sendSuccess(res, { deleted: true });
}));

adminRouter.get('/subscriptions', asyncHandler(async (_req, res) => sendSuccess(res, await adminListSubscriptions())));
adminRouter.get('/payments', asyncHandler(async (_req, res) => sendSuccess(res, await adminListPayments())));
adminRouter.get('/ai-usage', asyncHandler(async (_req, res) => sendSuccess(res, await listAiUsage())));
adminRouter.get('/ai-providers', asyncHandler(async (_req, res) => sendSuccess(res, await listAiProviders())));
adminRouter.put('/ai-providers', validateBody(providerSchema), asyncHandler(async (req, res) => {
  const { name, ...data } = req.body;
  sendSuccess(res, await upsertAiProvider(name, data));
}));
adminRouter.get('/conversations', asyncHandler(async (_req, res) => sendSuccess(res, await listConversations())));
adminRouter.get('/knowledge-jobs', asyncHandler(async (_req, res) => sendSuccess(res, await listKnowledgeJobs())));
adminRouter.get('/crawler-jobs', asyncHandler(async (_req, res) => sendSuccess(res, await listCrawlJobs())));
adminRouter.get('/settings', asyncHandler(async (_req, res) => sendSuccess(res, await listSettings())));
adminRouter.put('/settings', validateBody(settingSchema), asyncHandler(async (req, res) =>
  sendSuccess(res, await upsertSetting(req.body.key, req.body.value as never, req.body.description))));
