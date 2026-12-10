import { Router } from 'express';
import { authenticate, requireCustomer } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { asyncHandler } from '../../utils/async';
import { sendSuccess } from '../../utils/response';
import { businessSchema } from './business.validation';
import * as service from './business.service';

export const businessRouter = Router();
businessRouter.use(authenticate, requireCustomer);

businessRouter.get(
  '/',
  asyncHandler(async (req, res) => sendSuccess(res, await service.listBusinesses(req.user!.id))),
);

businessRouter.post(
  '/',
  validateBody(businessSchema),
  asyncHandler(async (req, res) => sendSuccess(res, await service.createBusiness(req.user!.id, req.body), undefined, 201)),
);

businessRouter.get(
  '/:businessId',
  asyncHandler(async (req, res) => sendSuccess(res, await service.getBusiness(req.user!.id, req.params.businessId))),
);

businessRouter.put(
  '/:businessId',
  validateBody(businessSchema.partial()),
  asyncHandler(async (req, res) =>
    sendSuccess(res, await service.updateBusiness(req.user!.id, req.params.businessId, req.body)),
  ),
);

businessRouter.delete(
  '/:businessId',
  asyncHandler(async (req, res) => {
    await service.deleteBusiness(req.user!.id, req.params.businessId);
    sendSuccess(res, { deleted: true });
  }),
);
