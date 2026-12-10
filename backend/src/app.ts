import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import { randomUUID } from 'node:crypto';
import { env } from './config/env';
import { logger } from './config/logger';
import { apiLimiter } from './middleware/rateLimit';
import { errorHandler, notFoundHandler } from './middleware/error';
import { authRouter } from './modules/auth/auth.routes';
import { publicProductRouter, adminPlanRouter, adminProductRouter } from './modules/products/product.routes';
import { businessRouter } from './modules/businesses/business.routes';
import { chatbotRouter } from './modules/chatbots/chatbot.routes';
import { knowledgeRouter } from './modules/knowledge/knowledge.routes';
import { chatRouter } from './modules/chat/chat.routes';
import { conversationRouter } from './modules/conversations/conversation.routes';
import { subscriptionRouter } from './modules/subscriptions/subscription.routes';
import { adminPaymentRouter, paymentRouter, webhookRouter } from './modules/subscriptions/payment.routes';
import { usageRouter } from './modules/usage/usage.routes';
import { adminRouter } from './modules/admin/admin.routes';

export function createApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy: false,
    }),
  );

  // The widget runs on third-party domains. Authorization is enforced server-side
  // (subscription, verified domain, usage limits), never by CORS alone.
  app.use(
    cors({
      origin: (origin, callback) => callback(null, origin ?? true),
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );

  app.use(
    express.json({
      limit: '12mb',
      verify: (req, _res, buffer) => {
        (req as express.Request).rawBody = buffer.toString('utf8');
      },
    }),
  );
  app.use(cookieParser());
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => (req.headers['x-request-id'] as string) ?? randomUUID(),
      autoLogging: !env.isTest,
    }),
  );
  app.use((req, _res, next) => {
    req.requestId = req.id as string | undefined;
    next();
  });

  app.get('/health', (_req, res) => res.status(200).json({ status: 'ok', uptime: process.uptime() }));

  // Standalone widget bundle. Built from widget/ via `npm run build`.
  app.get('/widget.js', (_req, res) => {
    const candidates = [
      path.resolve(process.cwd(), '..', 'widget', 'build', 'widget.js'),
      path.resolve(process.cwd(), 'widget', 'build', 'widget.js'),
      path.resolve(__dirname, '..', '..', '..', 'widget', 'build', 'widget.js'),
    ];
    const file = candidates.find((candidate) => fs.existsSync(candidate));
    if (!file) {
      res.status(404).type('text/plain').send('Widget bundle not built. Run `npm run build` in widget/.');
      return;
    }
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    // Always serve the latest bundle; stale cached widgets keep old human-mode bugs alive.
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(file);
  });

  app.use('/api/v1', apiLimiter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/products', publicProductRouter);
  app.use('/api/v1/chat', chatRouter);
  app.use('/api/v1/payments/webhook', webhookRouter);
  app.use('/api/v1/payments', paymentRouter);
  app.use('/api/v1/businesses', businessRouter);
  app.use('/api/v1/chatbots', chatbotRouter);
  app.use('/api/v1/knowledge', knowledgeRouter);
  app.use('/api/v1/conversations', conversationRouter);
  app.use('/api/v1/subscriptions', subscriptionRouter);
  app.use('/api/v1/usage', usageRouter);

  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/admin/products', adminProductRouter);
  app.use('/api/v1/admin/plans', adminPlanRouter);
  app.use('/api/v1/admin/payments', adminPaymentRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
