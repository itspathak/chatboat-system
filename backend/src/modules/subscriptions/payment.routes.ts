import { Router, type Request, type Response } from 'express';
import { prisma } from '../../config/database';
import { logger } from '../../config/logger';
import { authenticate, requireCustomer, requireAdmin } from '../../middleware/auth';
import { webhookLimiter } from '../../middleware/rateLimit';
import { asyncHandler } from '../../utils/async';
import { sendError, sendSuccess } from '../../utils/response';
import { verifyWebhookSignature } from './razorpay';
import { processWebhookEvent, adminListPayments, listPayments } from './subscription.service';

export const paymentRouter = Router();

paymentRouter.use(authenticate, requireCustomer);
paymentRouter.get('/', asyncHandler(async (req, res) => sendSuccess(res, await listPayments(req.user!.id))));

export const webhookRouter = Router();

webhookRouter.post(
  '/',
  webhookLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const rawBody = req.rawBody ?? (typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}));
    const signature = String(req.headers['x-razorpay-signature'] ?? '');
    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      sendError(res, 400, 'INVALID_PAYLOAD', 'Malformed webhook payload');
      return;
    }
    const eventId = String(payload.event_id ?? req.headers['x-razorpay-event-id'] ?? '');

    if (!verifyWebhookSignature(rawBody, signature)) {
      if (eventId) {
        await prisma.webhookEvent.create({
          data: {
            provider: 'razorpay',
            eventId: `invalid-${eventId}-${Date.now()}`,
            eventType: String(payload.event ?? 'unknown'),
            payload: payload as never,
            signatureValid: false,
            status: 'failed',
            error: 'Invalid signature',
          },
        }).catch(() => undefined);
      }
      sendError(res, 401, 'INVALID_SIGNATURE', 'Webhook signature verification failed');
      return;
    }

    if (eventId) {
      const existing = await prisma.webhookEvent.findUnique({ where: { eventId } });
      if (existing) {
        sendSuccess(res, { ignored: true, reason: 'duplicate' });
        return;
      }
    }

    const record = await prisma.webhookEvent.create({
      data: {
        provider: 'razorpay',
        eventId: eventId || `evt-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        eventType: String(payload.event ?? 'unknown'),
        payload: payload as never,
        signatureValid: true,
        status: 'received',
      },
    });

    try {
      await processWebhookEvent(payload as Parameters<typeof processWebhookEvent>[0]);
      await prisma.webhookEvent.update({
        where: { id: record.id },
        data: { status: 'processed', processedAt: new Date() },
      });
      sendSuccess(res, { processed: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await prisma.webhookEvent.update({ where: { id: record.id }, data: { status: 'failed', error: message } });
      logger.error({ err: error, eventType: payload.event }, 'Webhook processing failed');
      sendError(res, 500, 'WEBHOOK_PROCESSING_FAILED', 'Webhook processing failed');
    }
  }),
);

export const adminPaymentRouter = Router();
adminPaymentRouter.use(authenticate, requireAdmin);
adminPaymentRouter.get('/', asyncHandler(async (_req, res) => sendSuccess(res, await adminListPayments())));
