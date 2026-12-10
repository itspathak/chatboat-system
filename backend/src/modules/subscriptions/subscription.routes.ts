import { Router } from 'express';
import { authenticate, requireCustomer } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { asyncHandler } from '../../utils/async';
import { sendSuccess } from '../../utils/response';
import { checkoutSchema, verifyPaymentSchema } from './subscription.validation';
import * as service from './subscription.service';

export const subscriptionRouter = Router();
subscriptionRouter.use(authenticate, requireCustomer);

subscriptionRouter.get('/', asyncHandler(async (req, res) => sendSuccess(res, await service.listSubscriptions(req.user!.id))));

subscriptionRouter.get('/billing', asyncHandler(async (req, res) => sendSuccess(res, await service.getBilling(req.user!.id))));

subscriptionRouter.post(
  '/checkout',
  validateBody(checkoutSchema),
  asyncHandler(async (req, res) =>
    sendSuccess(res, await service.checkout(req.user!.id, req.body.planId, req.body.isUpgrade), undefined, 201),
  ),
);

subscriptionRouter.post(
  '/verify',
  validateBody(verifyPaymentSchema),
  asyncHandler(async (req, res) => sendSuccess(res, await service.verifyPayment(req.user!.id, req.body))),
);

subscriptionRouter.post(
  '/:subscriptionId/cancel',
  asyncHandler(async (req, res) => {
    await service.cancelSubscription(req.user!.id, req.params.subscriptionId);
    sendSuccess(res, { cancelled: true });
  }),
);
