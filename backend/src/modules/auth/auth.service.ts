import bcrypt from 'bcryptjs';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { ConflictError, UnauthorizedError, BadRequestError } from '../../utils/errors';
import { hashToken, randomToken } from '../../utils/crypto';
import { issueTokenPair, revokeRefreshToken, rotateRefreshToken } from '../../utils/tokens';
import { sendMail } from '../../services/mailer';
import { ensureFreeSubscription } from '../subscriptions/free-plan';
import type { RegisterInput } from './auth.validation';

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  emailVerifiedAt: true,
  createdAt: true,
} as const;

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: 'SUPER_ADMIN' | 'CUSTOMER';
  status: 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED';
  emailVerifiedAt: Date | null;
  createdAt: Date;
};

async function createVerificationToken(userId: string): Promise<string> {
  const token = randomToken(32);
  await prisma.user.update({
    where: { id: userId },
    data: { verificationTokenHash: hashToken(token) },
  });
  return token;
}

/** Local development convenience: console mail cannot be delivered to a real inbox,
 *  so newly registered users are immediately verified and given the seeded free plan.
 *  Production registration still requires email verification and a real payment. */
async function activateLocalDevelopmentSubscription(userId: string): Promise<void> {
  await ensureFreeSubscription(userId);
}

export async function register(input: RegisterInput): Promise<{ user: PublicUser; tokens: Awaited<ReturnType<typeof issueTokenPair>> }> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new ConflictError('An account with this email already exists');

  const localDevelopment = !env.isProduction && !env.isTest && env.mailProvider === 'console';
  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await prisma.user.create({
    data: {
      email: input.email,
      name: input.name,
      passwordHash,
      role: 'CUSTOMER',
      status: 'ACTIVE',
      ...(localDevelopment ? { emailVerifiedAt: new Date() } : {}),
      ...(input.businessName
        ? {
            businesses: {
              create: {
                name: input.businessName,
                category: input.businessCategory ?? 'General',
                description: '',
              },
            },
          }
        : {}),
    },
    select: USER_SELECT,
  });

  if (localDevelopment) {
    await activateLocalDevelopmentSubscription(user.id);
  } else {
    const token = await createVerificationToken(user.id);
    const verifyUrl = `${env.appUrl}/verify-email?token=${token}`;
    await sendMail(user.email, 'Verify your email', `Verify your email address: ${verifyUrl}`);
  }

  const tokens = await issueTokenPair(user);
  logger.info({ userId: user.id, localDevelopment }, 'New customer registered');
  return { user, tokens };
}

export async function login(email: string, password: string): Promise<{ user: PublicUser; tokens: Awaited<ReturnType<typeof issueTokenPair>> }> {
  const user = await prisma.user.findFirst({ where: { email, deletedAt: null } });
  if (!user) throw new UnauthorizedError('Invalid email or password');
  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) throw new UnauthorizedError('Invalid email or password');
  if (user.status === 'SUSPENDED') throw new UnauthorizedError('This account has been suspended');

  const publicUser = await prisma.user.findUnique({ where: { id: user.id }, select: USER_SELECT });
  if (!publicUser) throw new UnauthorizedError('Invalid email or password');
  const tokens = await issueTokenPair(publicUser);
  return { user: publicUser, tokens };
}

export async function logout(refreshToken?: string): Promise<void> {
  if (refreshToken) await revokeRefreshToken(refreshToken);
}

export async function refresh(refreshToken: string) {
  const result = await rotateRefreshToken(refreshToken);
  if (!result) throw new UnauthorizedError('Refresh token is invalid or expired');
  return result;
}

export async function verifyEmail(token: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { verificationTokenHash: hashToken(token) } });
  if (!user) throw new BadRequestError('Verification link is invalid or has already been used');
  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerifiedAt: new Date(), verificationTokenHash: null },
  });
}

export async function forgotPassword(email: string): Promise<void> {
  const user = await prisma.user.findFirst({ where: { email, deletedAt: null } });
  if (!user) return; // Do not disclose whether the account exists.
  const token = randomToken(32);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      resetTokenHash: hashToken(token),
      resetTokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  await sendMail(user.email, 'Reset your password', `Reset your password: ${env.appUrl}/reset-password?token=${token}`);
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { resetTokenHash: hashToken(token) } });
  if (!user || !user.resetTokenExpiresAt || user.resetTokenExpiresAt.getTime() < Date.now()) {
    throw new BadRequestError('Reset link is invalid or expired');
  }
  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, resetTokenHash: null, resetTokenExpiresAt: null },
  });
  await prisma.refreshToken.updateMany({ where: { userId: user.id }, data: { revokedAt: new Date() } });
}

export async function getMe(userId: string): Promise<PublicUser & { businesses: { id: string; name: string }[] }> {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { ...USER_SELECT, businesses: { where: { deletedAt: null }, select: { id: true, name: true } } },
  });
  if (!user) throw new UnauthorizedError('Account not found');
  return user;
}
