import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  users: [] as Record<string, any>[],
  tokens: [] as Record<string, any>[],
}));

function matches(record: Record<string, any>, where: Record<string, any>): boolean {
  return Object.entries(where).every(([key, value]) => record[key] === value);
}

vi.mock('../src/config/database', () => ({
  prisma: {
    user: {
      findUnique: async ({ where }: any) => state.users.find((user) => matches(user, where)) ?? null,
      findFirst: async ({ where }: any) => state.users.find((user) => matches(user, where && { ...where, deletedAt: null })) ?? null,
      create: async ({ data }: any) => {
        const user = { id: globalThis.crypto.randomUUID(), createdAt: new Date(), deletedAt: null, status: 'ACTIVE', ...data };
        state.users.push(user);
        return { ...user };
      },
      update: async ({ where, data }: any) => {
        const user = state.users.find((candidate) => matches(candidate, where));
        if (!user) throw new Error('user not found');
        Object.assign(user, data);
        return { ...user };
      },
    },
    refreshToken: {
      create: async ({ data }: any) => {
        const token = { id: globalThis.crypto.randomUUID(), revokedAt: null, createdAt: new Date(), ...data };
        state.tokens.push(token);
        return { ...token };
      },
      findUnique: async ({ where }: any) => state.tokens.find((token) => matches(token, where)) ?? null,
      update: async ({ where, data }: any) => {
        const token = state.tokens.find((candidate) => matches(candidate, where));
        if (!token) throw new Error('token not found');
        Object.assign(token, data);
        return { ...token };
      },
      updateMany: async ({ where, data }: any) => {
        state.tokens.filter((token) => matches(token, where)).forEach((token) => Object.assign(token, data));
        return { count: 1 };
      },
    },
  },
}));

vi.mock('../src/services/mailer', () => ({ sendMail: vi.fn(async () => undefined) }));

import * as auth from '../src/modules/auth/auth.service';
import { verifyAccessToken } from '../src/utils/tokens';

describe('authentication', () => {
  beforeEach(() => {
    state.users.length = 0;
    state.tokens.length = 0;
  });

  it('registers a customer with a hashed password and returns a usable access token', async () => {
    const result = await auth.register({
      email: 'customer@example.com',
      password: 'Password123',
      name: 'Test Customer',
    });
    expect(result.user.role).toBe('CUSTOMER');
    expect(state.users[0].passwordHash).not.toBe('Password123');
    expect(verifyAccessToken(result.tokens.accessToken).sub).toBe(result.user.id);
  });

  it('rejects duplicate email registration', async () => {
    const input = { email: 'dup@example.com', password: 'Password123', name: 'Dup User' };
    await auth.register(input);
    await expect(auth.register(input)).rejects.toMatchObject({ statusCode: 409 });
  });

  it('logs in only with the correct password', async () => {
    await auth.register({ email: 'login@example.com', password: 'Password123', name: 'Login User' });
    await expect(auth.login('login@example.com', 'WrongPassword1')).rejects.toMatchObject({ statusCode: 401 });
    const result = await auth.login('login@example.com', 'Password123');
    expect(result.user.email).toBe('login@example.com');
  });

  it('rotates refresh tokens and rejects replay of a used token', async () => {
    const registered = await auth.register({ email: 'refresh@example.com', password: 'Password123', name: 'Refresh User' });
    const first = await auth.refresh(registered.tokens.refreshToken);
    expect(first.tokens.refreshToken).not.toBe(registered.tokens.refreshToken);

    // Replay of the already-used token revokes the family and fails.
    await expect(auth.refresh(registered.tokens.refreshToken)).rejects.toMatchObject({ statusCode: 401 });
    await expect(auth.refresh(first.tokens.refreshToken)).rejects.toMatchObject({ statusCode: 401 });
  });

  it('verifies email using the hashed token', async () => {
    const { sendMail } = await import('../src/services/mailer');
    await auth.register({ email: 'verify@example.com', password: 'Password123', name: 'Verify User' });
    const call = vi.mocked(sendMail).mock.calls.at(-1);
    expect(call).toBeDefined();
    const url = String(call?.[2]);
    const token = url.split('token=')[1];
    expect(state.users[0].emailVerifiedAt).toBeUndefined();
    await auth.verifyEmail(token);
    expect(state.users[0].emailVerifiedAt).toBeInstanceOf(Date);
  });
});
