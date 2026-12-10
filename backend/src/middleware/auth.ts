import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@prisma/client';
import { prisma } from '../config/database';
import { UnauthorizedError, ForbiddenError } from '../utils/errors';
import { verifyAccessToken } from '../utils/tokens';
import { runWithScope } from './scope';

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7).trim();
  const cookies = (req.headers.cookie ?? '').split(';').map((c) => c.trim());
  const accessCookie = cookies.find((c) => c.startsWith('access_token='));
  return accessCookie ? decodeURIComponent(accessCookie.slice('access_token='.length)) : null;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) throw new UnauthorizedError('Please sign in to continue');
    const payload = verifyAccessToken(token);
    const user = await prisma.user.findFirst({
      where: { id: payload.sub, deletedAt: null, status: 'ACTIVE' },
      select: { id: true, email: true, role: true },
    });
    if (!user) throw new UnauthorizedError('Account is unavailable or suspended');
    req.user = user;
    runWithScope({ userId: user.id, isAdmin: user.role === 'SUPER_ADMIN' }, () => next());
  } catch (error) {
    if (error instanceof UnauthorizedError) return next(error);
    next(new UnauthorizedError('Invalid or expired access token'));
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) return next(new UnauthorizedError());
    if (!roles.includes(req.user.role)) return next(new ForbiddenError('Insufficient permissions'));
    next();
  };
}

/** Customers manage their own tenant; admins may use the same dashboard across tenants. */
export const requireCustomer = requireRole('CUSTOMER', 'SUPER_ADMIN');
export const requireAdmin = requireRole('SUPER_ADMIN');
