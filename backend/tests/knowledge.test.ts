import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  sources: [] as Record<string, any>[],
  indexed: [] as Record<string, any>[],
  searchCalls: [] as Record<string, any>[],
  stored: [] as Record<string, any>[],
}));

vi.mock('../src/config/database', () => ({
  prisma: {
    knowledgeBase: { findUnique: async () => ({ id: 'kb-1' }) },
    subscription: { findFirst: async () => null },
    usageRecord: { upsert: async () => ({}) },
    knowledgeSource: {
      findFirst: async () => null,
      findMany: async () => state.indexed,
      create: async ({ data }: any) => {
        const source = { id: `source-${state.sources.length + 1}`, ...data };
        state.sources.push(source);
        return source;
      },
    },
  },
}));

vi.mock('../src/jobs/queue', () => ({ enqueue: vi.fn(), resumePendingJobs: vi.fn() }));
vi.mock('../src/services/storage', () => ({
  getStorage: () => ({
    put: async (key: string, data: Buffer, contentType: string) => {
      state.stored.push({ key, size: data.length, contentType });
      return { key, size: data.length, contentType };
    },
    get: async () => Buffer.from(''),
    delete: async () => undefined,
    exists: async () => true,
  }),
}));
vi.mock('../src/services/vector', () => ({
  getVectorStore: () => ({
    name: 'mysql-fulltext',
    search: async (params: Record<string, any>) => {
      state.searchCalls.push(params);
      return [{ chunkId: 'chunk-1', sourceId: 'source-1', title: 'FAQ', content: 'Open 9-5', score: 1 }];
    },
    upsert: async () => undefined,
    remove: async () => undefined,
  }),
}));
vi.mock('../src/modules/ai', () => ({ getAiProvider: () => ({ embed: async () => [] }) }));
vi.mock('../src/modules/subscriptions/entitlements', () => ({ assertResourceLimit: async () => undefined }));
vi.mock('../src/modules/chatbots/chatbot.service', () => ({ findOwnedChatbot: async () => ({ id: 'BOT_1111111111' }), canonicalHost: (host: string) => host.replace(/^www\./, '') }));

import { extractDocumentText, extractHtmlText } from '../src/services/text/extract';
import { searchKnowledge, uploadDocument } from '../src/modules/knowledge/knowledge.service';

describe('document extraction and upload', () => {
  beforeEach(() => {
    state.sources.length = 0;
    state.stored.length = 0;
  });

  it('rejects unsupported file types', async () => {
    await expect(extractDocumentText(Buffer.from('hello world'), 'application/x-msdownload', 'virus.exe')).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it('keeps service labels and public contact information in crawled text', () => {
    const page = extractHtmlText('<title>Clinic</title><nav>Navigation</nav><h1>Services</h1><ul><li>Dental cleaning</li></ul><footer><address>help@clinic.example</address></footer>');
    expect(page).toMatchObject({ title: 'Clinic', text: 'Services\nDental cleaning\nhelp@clinic.example' });
  });

  it('extracts branding, published languages and factual Schema.org fields', () => {
    const page = extractHtmlText(`
      <html lang="en"><head>
        <meta property="og:site_name" content="North Clinic">
        <link rel="alternate" hreflang="fr" href="/fr/">
        <script type="application/ld+json">
          {"@type":"MedicalClinic","name":"North Clinic","telephone":"+1 555 010 0100",
           "openingHoursSpecification":{"@type":"OpeningHoursSpecification","dayOfWeek":"Monday","opens":"09:00","closes":"17:00"},
           "hasOfferCatalog":{"itemListElement":[{"@type":"Service","name":"Dental cleaning","offers":{"@type":"Offer","price":75,"priceCurrency":"USD"}}]}}
        </script>
        <script type="application/ld+json">malformed json</script>
      </head><body><p>Book an appointment online.</p></body></html>
    `);
    expect(page).toMatchObject({ siteName: 'North Clinic', languages: ['en', 'fr'], text: 'Book an appointment online.' });
    expect(page.facts).toEqual(expect.arrayContaining([
      expect.stringContaining('Phone: +1 555 010 0100'),
      expect.stringContaining('Opens: 09:00'),
      expect.stringContaining('For Dental cleaning; Price: 75 USD'),
    ]));
  });

  it('extracts plain text', async () => {
    const text = await extractDocumentText(Buffer.from('Opening hours are 9am to 5pm every day.'), 'text/plain', 'hours.txt');
    expect(text).toContain('9am to 5pm');
  });

  it('queues a valid TXT upload for indexing and rejects oversized files', async () => {
    const file = {
      buffer: Buffer.from('Service list: cleaning, repair and inspection are available.'),
      originalname: 'services.txt',
      mimetype: 'text/plain',
      size: 61,
    };
    const result = await uploadDocument('owner-1', 'BOT_1111111111', file);
    expect(result.status).toBe('queued');
    expect(state.sources[0].type).toBe('DOCUMENT');
    expect(state.stored[0].contentType).toBe('text/plain');

    await expect(uploadDocument('owner-1', 'BOT_1111111111', { ...file, size: 11 * 1024 * 1024 })).rejects.toMatchObject({
      statusCode: 400,
    });
  });
});

describe('knowledge retrieval', () => {
  it('delegates retrieval to the configured store with tenant-scoped knowledge base id', async () => {
    state.searchCalls.length = 0;
    state.indexed = [
      { id: 'source-1', type: 'WEBSITE', sourceUrl: 'https://www.clinic.example/contact' },
      { id: 'source-2', type: 'WEBSITE', sourceUrl: 'https://other.example/' },
      { id: 'source-3', type: 'DOCUMENT', sourceUrl: null },
    ];
    const hits = await searchKnowledge('BOT_1111111111', 'opening hours', 5, 'clinic.example');
    expect(hits[0]).toMatchObject({ content: 'Open 9-5', sourceUrl: 'https://www.clinic.example/contact' });
    expect(await searchKnowledge('BOT_1111111111', 'opening hours', 5, 'other.example')).toEqual([]);
    await searchKnowledge('BOT_1111111111', 'opening hours', 5, 'clinic.example', true, true);
    expect(state.searchCalls[state.searchCalls.length - 1]?.sourceIds).toEqual(['source-1', 'source-3']);
    expect(state.searchCalls[0]).toMatchObject({ knowledgeBaseId: 'kb-1', query: 'opening hours', topK: 5, sourceIds: ['source-1'] });
  });
});
