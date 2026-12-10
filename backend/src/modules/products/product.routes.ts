import { Router } from 'express';
import { authenticate, requireAdmin } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { asyncHandler } from '../../utils/async';
import { sendSuccess } from '../../utils/response';
import { planSchema, productSchema } from './product.validation';
import * as service from './product.service';

export const publicProductRouter = Router();

publicProductRouter.get(
  '/',
  asyncHandler(async (_req, res) => sendSuccess(res, await service.listPublicProducts())),
);

publicProductRouter.get(
  '/:slug',
  asyncHandler(async (req, res) => sendSuccess(res, await service.getPublicProduct(req.params.slug))),
);

export const adminProductRouter = Router();
adminProductRouter.use(authenticate, requireAdmin);

adminProductRouter.get(
  '/',
  asyncHandler(async (_req, res) => sendSuccess(res, await service.listAllProducts())),
);
adminProductRouter.post('/', validateBody(productSchema), asyncHandler(async (req, res) => sendSuccess(res, await service.createProduct(req.body), undefined, 201)));
adminProductRouter.get('/:id', asyncHandler(async (req, res) => sendSuccess(res, await service.getProduct(req.params.id))));
adminProductRouter.put('/:id', validateBody(productSchema.partial()), asyncHandler(async (req, res) => sendSuccess(res, await service.updateProduct(req.params.id, req.body))));
adminProductRouter.delete('/:id', asyncHandler(async (req, res) => {
  await service.deleteProduct(req.params.id);
  sendSuccess(res, { deleted: true });
}));

export const adminPlanRouter = Router();
adminPlanRouter.use(authenticate, requireAdmin);

adminPlanRouter.get('/', asyncHandler(async (_req, res) => sendSuccess(res, await service.listPlans())));
adminPlanRouter.post('/', validateBody(planSchema), asyncHandler(async (req, res) => sendSuccess(res, await service.createPlan(req.body), undefined, 201)));
adminPlanRouter.get('/:id', asyncHandler(async (req, res) => sendSuccess(res, await service.getPlan(req.params.id))));
adminPlanRouter.put('/:id', validateBody(planSchema.partial()), asyncHandler(async (req, res) => sendSuccess(res, await service.updatePlan(req.params.id, req.body))));
adminPlanRouter.delete('/:id', asyncHandler(async (req, res) => {
  await service.deletePlan(req.params.id);
  sendSuccess(res, { deleted: true });
}));
