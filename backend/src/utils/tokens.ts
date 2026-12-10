import jwt from 'jsonwebtoken';
import type { UserRole } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/database';
import { hashToken, randomToken } from './crypto';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  type: 'access';
}

export function signAccessToken(user: { id: string; email: string; role: UserRole }): string {
  const payload: AccessTokenPayload = { sub: user.id, email: user.email, role: user.role, type: 'access' };
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.accessTtl as jwt.SignOptions['expiresIn'],
    issuer: 'chatbot-saas',
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.jwtSecret, { issuer: 'chatbot-saas' });
  if (typeof decoded === 'string' || decoded.type !== 'access') {
    throw new Error('Invalid access token');
  }
  return decoded as AccessTokenPayload;
}

/**
 * Issues an access token and a rotating opaque refresh token. The refresh token
 * itself is never stored — only its SHA-256 hash.
 */
export async function issueTokenPair(user: { id: string; email: string; role: UserRole }): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}> {
  const accessToken = signAccessToken(user);
  const refreshToken = randomToken(48);
  const expiresAt = new Date(Date.now() + env.refreshTtlDays * 24 * 60 * 60 * 1000);
  await prisma.refreshToken.create({
    data: { userId: user.id, tokenHash: hashToken(refreshToken), expiresAt },
  });
  const decoded = jwt.decode(accessToken) as jwt.JwtPayload | null;
  const expiresIn = (decoded?.exp ?? 0) - Math.floor(Date.now() / 1000);
  return { accessToken, refreshToken, expiresIn };
}

export async function rotateRefreshToken(rawToken: string): Promise<{
  user: { id: string; email: string; role: UserRole };
  tokens: { accessToken: string; refreshToken: string; expiresIn: number };
} | null> {
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(rawToken) } });
  if (!stored || stored.expiresAt.getTime() < Date.now()) return null;

  // Reuse detection: revoke all tokens for this user if an already-rotated token is replayed.
  if (stored.revokedAt) {
    await prisma.refreshToken.updateMany({ where: { userId: stored.userId }, data: { revokedAt: new Date() } });
    return null;
  }

  const user = await prisma.user.findFirst({
    where: { id: stored.userId, deletedAt: null, status: 'ACTIVE' },
    select: { id: true, email: true, role: true },
  });
  if (!user) return null;

  const tokens = await issueTokenPair(user);
  await prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
  return { user, tokens };
}

export async function revokeRefreshToken(rawToken: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(rawToken) },
    data: { revokedAt: new Date() },
  });
}
