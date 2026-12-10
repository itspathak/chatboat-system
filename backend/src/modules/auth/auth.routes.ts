import { Router, type CookieOptions, type Request, type Response } from 'express';
import { authenticate } from '../../middleware/auth';
import { authLimiter } from '../../middleware/rateLimit';
import { validateBody } from '../../middleware/validate';
import { asyncHandler } from '../../utils/async';
import { BadRequestError } from '../../utils/errors';
import { sendSuccess } from '../../utils/response';
import { env } from '../../config/env';
import * as service from './auth.service';
import {
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
  tokenSchema,
} from './auth.validation';

export const authRouter = Router();

type Tokens = { accessToken: string; refreshToken: string; expiresIn: number };

function cookieOptions(maxAge: number, path = '/'): CookieOptions {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: 'lax',
    domain: env.cookieDomain,
    path,
    maxAge,
  };
}

function setCookies(res: Response, tokens: Tokens): void {
  res.cookie('access_token', tokens.accessToken, cookieOptions(tokens.expiresIn * 1000));
  res.cookie('refresh_token', tokens.refreshToken, cookieOptions(env.refreshTtlDays * 86_400_000, '/api/v1/auth'));
}

function clearCookies(res: Response): void {
  res.clearCookie('access_token', cookieOptions(0));
  res.clearCookie('refresh_token', cookieOptions(0, '/api/v1/auth'));
}

function readRefreshCookie(req: Request): string | undefined {
  const raw = (req.headers.cookie ?? '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('refresh_token='));
  return raw ? decodeURIComponent(raw.slice('refresh_token='.length)) : undefined;
}

authRouter.post(
  '/register',
  authLimiter,
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const result = await service.register(req.body);
    setCookies(res, result.tokens);
    sendSuccess(res, { user: result.user, accessToken: result.tokens.accessToken }, undefined, 201);
  }),
);

authRouter.post(
  '/login',
  authLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const result = await service.login(req.body.email, req.body.password);
    setCookies(res, result.tokens);
    sendSuccess(res, { user: result.user, accessToken: result.tokens.accessToken });
  }),
);

authRouter.post(
  '/logout',
  authenticate,
  asyncHandler(async (req, res) => {
    await service.logout(req.body?.refreshToken ?? readRefreshCookie(req));
    clearCookies(res);
    sendSuccess(res, { loggedOut: true });
  }),
);

authRouter.post(
  '/refresh',
  authLimiter,
  validateBody(refreshSchema),
  asyncHandler(async (req, res) => {
    const token = req.body.refreshToken ?? readRefreshCookie(req);
    if (!token) throw new BadRequestError('Refresh token required');
    const result = await service.refresh(token);
    setCookies(res, result.tokens);
    sendSuccess(res, { accessToken: result.tokens.accessToken, expiresIn: result.tokens.expiresIn });
  }),
);

authRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    sendSuccess(res, await service.getMe(req.user!.id));
  }),
);

authRouter.post(
  '/verify-email',
  authLimiter,
  validateBody(tokenSchema),
  asyncHandler(async (req, res) => {
    await service.verifyEmail(req.body.token);
    sendSuccess(res, { verified: true });
  }),
);

authRouter.post(
  '/forgot-password',
  authLimiter,
  validateBody(forgotPasswordSchema),
  asyncHandler(async (req, res) => {
    await service.forgotPassword(req.body.email);
    sendSuccess(res, { message: 'If this email exists, a reset link has been sent' });
  }),
);

authRouter.post(
  '/reset-password',
  authLimiter,
  validateBody(resetPasswordSchema),
  asyncHandler(async (req, res) => {
    await service.resetPassword(req.body.token, req.body.password);
    sendSuccess(res, { message: 'Password updated. Please sign in.' });
  }),
);
