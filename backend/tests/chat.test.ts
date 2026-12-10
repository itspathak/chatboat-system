import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  bot: {
    id: 'BOT_1111111111',
    ownerId: 'owner-1',
    status: 'ACTIVE',
    name: 'Clinic Bot',
    welcomeMessage: 'Hello',
    customInstructions: null,
    aiConfig: { model: 'gpt-4o-mini', temperature: 0.3 },
    deletedAt: null,
    business: {
      name: 'Dental Clinic',
      category: 'Dental clinic',
      description: 'Family dental care',
      websiteUrl: null,
      address: null,
      phone: null,
      email: null,
      openingHours: null,
      services: null,
      additionalInstructions: null,
    },
    product: { systemPrompt: 'You are a helpful assistant.' },
  },
  entitlement: {
    subscriptionId: 'sub-1',
    status: 'active' as string,
    usable: true,
    limits: { messages: 10, tokens: 1000, documents: 5, pages: 5, chatbots: 2 },
  },
  usage: { messages: 0, tokens: 0 },
  domainAllowed: true,
  verifiedHosts: [] as string[],
  upserts: [] as any[],
  sessions: new Map<string, any>(),
  hits: [] as any[],
  websiteProfile: null as { siteName: string; description?: string; offerings?: string[]; organizationType?: string } | null,
  completionMessages: [] as { role: string; content: string }[],
  retrievalQuery: '',
  messages: [] as any[],
}));

vi.mock('../src/config/database', () => {
  const prisma = {
    chatbot: { findFirst: async () => ({ ...state.bot }) },
    conversation: {
      findUnique: async ({ where }: any) => {
        const { chatbotId, visitorSessionId, conversationType } = where.chatbotId_visitorSessionId_conversationType;
        return state.sessions.get([chatbotId, visitorSessionId, conversationType].join(':')) ?? null;
      },
      upsert: async ({ where, create, update }: any) => {
        state.upserts.push({ where, create, update });
        const type = where.chatbotId_visitorSessionId_conversationType?.conversationType ?? 'ai';
        const key = [create.chatbotId, create.visitorSessionId, type].join(':');
        if (!state.sessions.has(key)) state.sessions.set(key, { id: `conversation-${type}`, lastMessageAt: null, ...create });
        return state.sessions.get(key);
      },
      createMany: async ({ data }: any) => {
        const key = [data.chatbotId, data.visitorSessionId, data.conversationType].join(':');
        state.upserts.push({ create: data });
        if (!state.sessions.has(key)) state.sessions.set(key, { id: 'conversation-expert', lastMessageAt: null, ...data });
      },
      update: async ({ where }: any) => {
        const session = where.chatbotId_visitorSessionId_conversationType;
        const key = session ? [session.chatbotId, session.visitorSessionId, session.conversationType].join(':') : '';
        return state.sessions.get(key) ?? { lastMessageAt: null };
      },
    },
    message: {
      findUnique: async ({ where }: any) => state.messages.find((message) => message.id === where.id) ?? null,
      findMany: async ({ where }: any) =>
        state.messages.filter(
          (message) =>
            (where?.OR
              ? where.OR.some((scope: any) => scope.conversationId === message.conversationId ||
                  (scope.sources?.equals && scope.sources.equals === message.sources?.expertConversationId))
              : message.conversationId === where?.conversationId) &&
            (!where?.role?.in || where.role.in.includes(message.role)),
        ),
      findFirst: async ({ where }: any) =>
        state.messages.find(
          (message) =>
            message.conversationId === where.conversationId &&
            (!where.role || message.role === where.role) &&
            (!where.createdAt || message.createdAt.getTime() === where.createdAt.getTime()) &&
            (!where.content ||
              (typeof where.content === 'string'
                ? message.content === where.content
                : !where.content.startsWith || message.content.startsWith(where.content.startsWith))),
        ) ?? null,
      create: async ({ data }: any) => {
        const message = { ...data, id: data.id ?? `message-${state.messages.length + 1}`, createdAt: data.createdAt ?? new Date() };
        state.messages.push(message);
        return message;
      },
    },
    usageRecord: { upsert: async () => ({}) },
    aiProviderConfig: { findFirst: async () => null },
    adminSetting: { findUnique: async () => null },
  };
  return { prisma: { ...prisma, $transaction: async (callback: (tx: typeof prisma) => unknown) => callback(prisma) } };
});

vi.mock('../src/modules/subscriptions/entitlements', () => ({
  getEntitlement: async () => state.entitlement,
  getUsage: async () => state.usage,
  monthStart: () => new Date(Date.UTC(2026, 0, 1)),
}));

vi.mock('../src/modules/chatbots/chatbot.service', () => ({
  isDomainAllowed: async () => state.domainAllowed,
  getVerifiedWebsiteHosts: async () => state.verifiedHosts,
  canonicalHost: (host: string) => host.replace(/^www\./, ''),
}));

vi.mock('../src/modules/knowledge/knowledge.service', () => ({
  searchKnowledge: async (_chatbotId: string, query: string) => {
    state.retrievalQuery = query;
    return state.hits;
  },
  getWebsiteProfile: async () => state.websiteProfile,
}));

vi.mock('../src/modules/ai', () => ({
  getAiProvider: () => ({
    name: 'test',
    chat: async ({ messages }: { messages: typeof state.completionMessages }) => {
      state.completionMessages = messages;
      return {
        content: 'We are open 9am to 5pm.',
        usage: { promptTokens: 100, completionTokens: 20, totalTokens: 120 },
        model: 'gpt-4o-mini',
      };
    },
    embed: async () => [],
  }),
}));

import { handleChatMessage, listExpertMessages, requestHandoff, sendLiveMessage } from '../src/modules/chat/chat.service';

const input = {
  chatbotId: 'BOT_1111111111',
  sessionId: 'session-abcdef',
  message: 'What are your opening hours?',
};

describe('RAG chat engine', () => {
  beforeEach(() => {
    state.websiteProfile = null;
    state.verifiedHosts = [];
    state.entitlement.status = 'active';
    state.entitlement.usable = true;
    state.entitlement.limits.messages = 10;
    state.usage.messages = 0;
    state.domainAllowed = true;
    state.bot.status = 'ACTIVE';
    state.upserts.length = 0;
    state.messages.length = 0;
    state.sessions.clear();
    state.hits = [{ chunkId: 'chunk-1', sourceId: 'source-1', title: 'Hours', content: 'Open 9am to 5pm', score: 1 }];
  });

  it('answers using retrieved knowledge and records usage', async () => {
    const response = await handleChatMessage(input, { origin: 'https://clinic.example' });
    expect(response.reply).toBe('We are open 9am to 5pm.');
    expect(response.conversationId).toBe('conversation-ai');
    expect(response.sources[0].title).toBe('Hours');
  });

  it('keeps AI answers in an AI conversation and never escalates them', async () => {
    await handleChatMessage(input, { origin: 'https://clinic.example' });
    const write = state.upserts.find(
      (entry) => entry.where.chatbotId_visitorSessionId_conversationType?.conversationType === 'ai',
    );
    expect(write).toBeTruthy();
    expect(write.create.status).toBe('open');
    expect(write.create.websiteHost).toBe('clinic.example');
    expect(state.upserts.some((entry) => entry.create.status === 'escalated')).toBe(false);
  });

  it('offers a human handoff when the visitor explicitly asks for a person', async () => {
    const response = await handleChatMessage(
      { ...input, message: 'Can I talk to a human representative?' },
      { origin: 'https://clinic.example' },
    );
    expect(response.needsHuman).toBe(true);
  });

  it('reuses one expert conversation and one handoff note across repeated clicks', async () => {
    const first = await requestHandoff(
      { ...input, message: 'Please help me with my appointment' },
      { origin: 'https://clinic.example' },
    );
    const second = await requestHandoff(
      { ...input, message: 'Please help me with my appointment' },
      { origin: 'https://clinic.example' },
    );
    const third = await requestHandoff(
      { ...input, message: 'Please help me with my appointment' },
      { origin: 'https://clinic.example' },
    );

    expect(second.conversationId).toBe(first.conversationId);
    expect(third.conversationId).toBe(first.conversationId);
    expect(second.messageId).toBe(third.messageId);
    expect(state.messages).toHaveLength(1);
    const expertWrites = state.upserts.filter(
      (entry) => entry.create.conversationType === 'expert',
    );
    expect(expertWrites).toHaveLength(3);
    expect(expertWrites.every((entry) => entry.create.status === 'escalated')).toBe(true);
    expect(state.messages.filter((message) => message.role === 'system')).toHaveLength(1);
    expect(state.messages.filter((message) => message.role === 'user')).toHaveLength(0);
  });

  it('offers handoff for missing website evidence without creating an expert session', async () => {
    state.hits = [];
    const reply = await handleChatMessage(input, { origin: 'https://clinic.example' });
    expect(reply).toMatchObject({ needsHuman: true, sources: [] });
    expect(reply.reply).toContain("I don't have that information");
    expect([...state.sessions.values()].map((session) => session.conversationType)).toEqual(['ai']);
  });

  it('does not mistake a normal product question about sales for human intent', async () => {
    const reply = await handleChatMessage({ ...input, message: 'What sales software do you offer?' }, { origin: 'https://clinic.example' });
    expect(reply.needsHuman).toBe(false);
  });

  it('requires a handoff, deduplicates retries, and restores only the matching expert session', async () => {
    const request = { origin: 'https://clinic.example' };
    await handleChatMessage(input, request);
    await expect(sendLiveMessage(input, request)).rejects.toMatchObject({ statusCode: 404 });
    const expert = await requestHandoff(input, request);
    state.hits = [];
    const followUp = { ...input, message: 'Can I book on Tuesday?', clientMessageId: 'b8ef96c1-45fe-4cc8-a280-aaf2a4c0968b' };
    const sent = await sendLiveMessage(followUp, request);
    expect(await sendLiveMessage(followUp, request)).toEqual(sent);
    expect(sent.conversationId).toBe(expert.conversationId);
    const history = await listExpertMessages(input.chatbotId, input.sessionId, undefined, { includeHistory: true, requestMeta: request });
    expect(history.map((message) => message.role)).toEqual(['system', 'user']);
    await expect(listExpertMessages(input.chatbotId, 'another-visitor', undefined, { requestMeta: request })).rejects.toMatchObject({ statusCode: 404 });
    await expect(listExpertMessages(input.chatbotId, input.sessionId, undefined, { requestMeta: { origin: 'https://another-site.example' } })).rejects.toMatchObject({ statusCode: 404 });
  });

  it('answers grounded follow-ups during handoff and restores them without adding them to the expert inbox', async () => {
    const request = { origin: 'https://clinic.example' };
    const expert = await requestHandoff(input, request);
    const followUp = { ...input, clientMessageId: 'b8ef96c1-45fe-4cc8-a280-aaf2a4c0968b' };

    const answered = await sendLiveMessage(followUp, request);
    expect(answered).toMatchObject({ conversationId: 'conversation-ai', reply: 'We are open 9am to 5pm.' });
    expect(await sendLiveMessage(followUp, request)).toEqual(answered);
    expect(state.messages.filter((message) => message.conversationId === expert.conversationId)).toHaveLength(1);

    const history = await listExpertMessages(input.chatbotId, input.sessionId, undefined, { includeHistory: true, requestMeta: request });
    expect(history.map((message) => message.role)).toEqual(['system', 'user', 'assistant']);
    expect(history[2]).toMatchObject({ websiteAssistant: true, expert: false });
  });

  it.each(['Hi', 'How are you?', 'Hello, who are you?', 'What can you do?', 'Thank you.', 'Bye.'])(
    'handles %s without website hits or an expert handoff',
    async (message) => {
      state.hits = [];
      state.websiteProfile = { siteName: 'Verified Site' };
      const answer = await handleChatMessage({ ...input, message }, { origin: 'https://clinic.example' });
      expect(answer).toMatchObject({ needsHuman: false, sources: [] });
      if (message.includes('you?') || message === 'Hi') expect(answer.reply).toContain('Verified Site');
    },
  );

  it('answers small talk inside an existing expert session without queuing it', async () => {
    const request = { origin: 'https://clinic.example' };
    const expert = await requestHandoff(input, request);
    state.hits = [];
    const answer = await sendLiveMessage({ ...input, message: 'How are you?' }, request);
    expect(answer.reply).toContain('Dental Clinic');
    expect(state.messages.filter((message) => message.conversationId === expert.conversationId)).toHaveLength(1);
  });

  it('sends the verified website identity, offerings, evidence and scoped history to the provider', async () => {
    state.verifiedHosts = ['clinic.example'];
    state.websiteProfile = {
      siteName: 'Verified Business',
      description: 'A description from the site',
      offerings: ['Consultation'],
      organizationType: 'Organization',
    };
    const request = { origin: 'https://clinic.example' };
    await handleChatMessage(input, request);
    await handleChatMessage({ ...input, message: 'And what about weekends?' }, request);

    expect(state.completionMessages[0].content).toContain('Current website domain: clinic.example');
    expect(state.completionMessages[0].content).toContain('Name: Verified Business');
    expect(state.completionMessages[0].content).toContain('A description from the site');
    expect(state.completionMessages[0].content).toContain('Offerings published on this website: Consultation');
    expect(state.completionMessages[0].content).toContain('Open 9am to 5pm');
    expect(state.completionMessages.slice(1)).toContainEqual({ role: 'user', content: input.message });
    expect(state.retrievalQuery).toContain(input.message);
  });

  it.each([
    'aap ai ho kya', 'are you gemini', 'are you powered by Gemini?',
    '\u0915\u094d\u092f\u093e \u0906\u092a AI \u0939\u0948\u0902?',
  ])('answers "%s" with the website identity in both chat modes', async (message) => {
    state.hits = [];
    state.websiteProfile = { siteName: 'Verified Business' };
    const request = { origin: 'https://clinic.example' };
    const regular = await handleChatMessage({ ...input, message }, request);
    expect(regular).toMatchObject({ needsHuman: false, sources: [] });
    expect(regular.reply).toContain('Verified Business');

    const expert = await requestHandoff(input, request);
    const live = await sendLiveMessage({ ...input, message }, request);
    expect(live.reply).toBe(regular.reply);
    expect(live.conversationId).not.toBe(expert.conversationId);
  });

  it('blocks chatbots whose subscription is not usable', async () => {
    state.entitlement.usable = false;
    state.entitlement.status = 'past_due';
    await expect(handleChatMessage(input, { origin: 'https://clinic.example' })).rejects.toMatchObject({ statusCode: 403 });
  });

  it('blocks requests from domains that are not allowed', async () => {
    state.domainAllowed = false;
    await expect(handleChatMessage(input, { origin: 'https://attacker.example' })).rejects.toMatchObject({ statusCode: 403 });
  });

  it('blocks requests after the monthly message limit is reached', async () => {
    state.usage.messages = 10;
    await expect(handleChatMessage(input, { origin: 'https://clinic.example' })).rejects.toMatchObject({ statusCode: 403 });
  });

  it('blocks suspended chatbots', async () => {
    state.bot.status = 'SUSPENDED';
    await expect(handleChatMessage(input, { origin: 'https://clinic.example' })).rejects.toMatchObject({ statusCode: 404 });
  });
});
