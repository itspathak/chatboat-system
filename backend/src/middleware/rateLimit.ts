import type { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { sendError } from '../utils/response';

const skipTests = () => env.isTest;

const handler = (_req: Request, res: Response) => {
  sendError(res, 429, 'RATE_LIMITED', 'Too many requests, please try again later');
};

export const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: skipTests,
  handler,
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: skipTests,
  handler,
  skipSuccessfulRequests: false,
});

export const chatLimiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: skipTests,
  handler,
  keyGenerator: (req) => `${req.ip}:${String(req.body?.chatbotId ?? '')}`,
});

export const webhookLimiter = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: skipTests,
  handler,
});
