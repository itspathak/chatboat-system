import type { ErrorRequestHandler, Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { AppError } from '../utils/errors';
import { sendError } from '../utils/response';

export const notFoundHandler = (req: Request, res: Response): void => {
  sendError(res, 404, 'NOT_FOUND', `Route ${req.method} ${req.path} not found`);
};

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (res.headersSent) return;

  if (error instanceof ZodError) {
    const issue = error.issues[0];
    const field = issue?.path.length ? issue.path.join('.') : 'request';
    const message = issue?.message ? `${field}: ${issue.message}` : 'Invalid request';
    sendError(res, 400, 'VALIDATION_ERROR', message, error.flatten());
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      sendError(res, 409, 'DUPLICATE', 'A record with these values already exists', error.meta?.target);
      return;
    }
    if (error.code === 'P2025') {
      sendError(res, 404, 'NOT_FOUND', 'Resource not found');
      return;
    }
  }

  if (error instanceof SyntaxError && 'body' in error) {
    sendError(res, 400, 'INVALID_JSON', 'Malformed JSON body');
    return;
  }

  if (error instanceof AppError) {
    sendError(res, error.statusCode, error.code, error.message, error.details);
    return;
  }

  logger.error({ err: error, path: req.path }, 'Unhandled request error');
  sendError(res, 500, 'INTERNAL_ERROR', env.isProduction ? 'Something went wrong' : String(error));
};
