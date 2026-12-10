import { describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  chatbots: [
    { id: 'BOT_AAAAAAAAAA', ownerId: 'user-a', deletedAt: null, status: 'ACTIVE' },
    { id: 'BOT_BBBBBBBBBB', ownerId: 'user-b', deletedAt: null, status: 'ACTIVE' },
  ],
  businesses: [{ id: 'biz-a', ownerId: 'user-a', deletedAt: null, name: 'Clinic A' }],
  domains: [{ chatbotId: 'BOT_AAAAAAAAAA', domain: 'clinica.example', verified: true, deletedAt: null }],
}));

vi.mock('../src/config/database', () => ({
  prisma: {
    chatbot: {
      findFirst: async ({ where }: any) =>
        state.chatbots.find((bot) => Object.entries(where).every(([key, value]) => (bot as any)[key] === value)) ?? null,
    },
    business: {
      findFirst: async ({ where }: any) =>
        state.businesses.find((business) => Object.entries(where).every(([key, value]) => (business as any)[key] === value)) ?? null,
    },
    websiteDomain: {
      findMany: async ({ where }: any) =>
        state.domains.filter((domain) => Object.entries(where).every(([key, value]) => (domain as any)[key] === value)),
    },
  },
}));

import { findOwnedChatbot, isDomainAllowed } from '../src/modules/chatbots/chatbot.service';
import { getBusiness } from '../src/modules/businesses/business.service';

describe('tenant isolation', () => {
  it('lets an owner load their own chatbot', async () => {
    const bot = await findOwnedChatbot('user-a', 'BOT_AAAAAAAAAA');
    expect(bot.ownerId).toBe('user-a');
  });

  it('hides another customer chatbot and business', async () => {
    await expect(findOwnedChatbot('user-a', 'BOT_BBBBBBBBBB')).rejects.toMatchObject({ statusCode: 404 });
    await expect(getBusiness('user-b', 'biz-a')).rejects.toMatchObject({ statusCode: 404 });
  });

  it('enforces verified-domain restrictions for public chat', async () => {
    expect(await isDomainAllowed('BOT_AAAAAAAAAA', 'clinica.example')).toBe(true);
    expect(await isDomainAllowed('BOT_AAAAAAAAAA', 'www.clinica.example')).toBe(true);
    expect(await isDomainAllowed('BOT_AAAAAAAAAA', 'attacker.example')).toBe(false);
    expect(await isDomainAllowed('BOT_AAAAAAAAAA', undefined)).toBe(false);
  });
});
