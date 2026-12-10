import { Router } from 'express';
import { authenticate, requireCustomer } from '../../middleware/auth';
import { asyncHandler } from '../../utils/async';
import { sendSuccess } from '../../utils/response';
import { prisma } from '../../config/database';
import { getEntitlement, getUsage } from '../subscriptions/entitlements';

export const usageRouter = Router();
usageRouter.use(authenticate, requireCustomer);

usageRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const [entitlement, total, perBot] = await Promise.all([
      getEntitlement(req.user!.id),
      getUsage(req.user!.id),
      prisma.usageRecord.findMany({
        where: { userId: req.user!.id, periodStart: { gte: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)) } },
        include: { chatbot: { select: { id: true, name: true } } },
      }),
    ]);
    sendSuccess(res, {
      limits: entitlement?.limits ?? null,
      subscription: entitlement ? { status: entitlement.status, usable: entitlement.usable } : null,
      currentPeriod: total,
      chatbots: perBot,
    });
  }),
);
