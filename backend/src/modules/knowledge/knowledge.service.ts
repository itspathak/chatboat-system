import { randomUUID } from 'node:crypto';
import { Prisma, type KnowledgeSourceType } from '@prisma/client';
import { prisma } from '../../config/database';
import { logger } from '../../config/logger';
import { BadRequestError, NotFoundError } from '../../utils/errors';
import { isAdminScope } from '../../middleware/scope';
import { hashToken, randomToken } from '../../utils/crypto';
import { enqueue } from '../../jobs/queue';
import { getStorage } from '../../services/storage';
import { getVectorStore } from '../../services/vector';
import { MySqlFullTextStore } from '../../services/vector/mysql-fulltext.store';
import { chunkText } from '../../services/text/chunk';
import { extractDocumentText } from '../../services/text/extract';
import { getAiProvider } from '../ai';
import type { SearchHit } from '../../services/vector/vector.interface';
import { canonicalHost, findOwnedChatbot } from '../chatbots/chatbot.service';
import { assertResourceLimit } from '../subscriptions/entitlements';

export interface UploadedFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

export async function listSources(userId: string, chatbotId: string) {
  await findOwnedChatbot(userId, chatbotId);
  return prisma.knowledgeSource.findMany({
    where: {
      knowledgeBase: { chatbotId },
      deletedAt: null,
    },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      type: true,
      sourceUrl: true,
      mimeType: true,
      fileSize: true,
      status: true,
      chunkCount: true,
      errorMessage: true,
      retryCount: true,
      lastIndexedAt: true,
      createdAt: true,
    },
  });
}

async function ownedSource(userId: string, sourceId: string) {
  const source = await prisma.knowledgeSource.findFirst({
    where: { id: sourceId, deletedAt: null, knowledgeBase: { chatbot: { deletedAt: null, ...(isAdminScope() ? {} : { ownerId: userId }) } } },
    include: { knowledgeBase: { select: { chatbotId: true } } },
  });
  if (!source) throw new NotFoundError('Knowledge source not found');
  return source;
}

export async function createManualSource(
  userId: string,
  chatbotId: string,
  input: { name: string; content: string; type?: KnowledgeSourceType },
): Promise<{ id: string; status: string }> {
  await findOwnedChatbot(userId, chatbotId);
  if (input.content.trim().length < 10) throw new BadRequestError('Content is too short');
  const knowledgeBase = await prisma.knowledgeBase.findUnique({ where: { chatbotId }, select: { id: true } });
  if (!knowledgeBase) throw new NotFoundError('Knowledge base not found');
  const checksum = hashToken(input.content.trim());
  const duplicate = await prisma.knowledgeSource.findFirst({
    where: { knowledgeBaseId: knowledgeBase.id, checksum, deletedAt: null },
  });
  if (duplicate) throw new BadRequestError('This content has already been added');

  const source = await prisma.knowledgeSource.create({
    data: {
      knowledgeBaseId: knowledgeBase.id,
      type: input.type ?? 'MANUAL',
      name: input.name,
      status: 'queued',
      checksum,
      metadata: { content: input.content.trim() } as never,
    },
  });
  enqueue(() => processKnowledgeSource(source.id));
  return { id: source.id, status: 'queued' };
}

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export async function uploadDocument(
  userId: string,
  chatbotId: string,
  file: UploadedFile,
): Promise<{ id: string; status: string }> {
  await findOwnedChatbot(userId, chatbotId);
  await assertResourceLimit(userId, 'documents');
  if (!file.buffer?.length) throw new BadRequestError('Uploaded file is empty');
  if (file.size > MAX_FILE_SIZE) throw new BadRequestError('File exceeds the 10 MB limit');

  // Validate the text before accepting the file so failures appear immediately.
  await extractDocumentText(file.buffer, file.mimetype, file.originalname);

  const knowledgeBase = await prisma.knowledgeBase.findUnique({ where: { chatbotId }, select: { id: true } });
  if (!knowledgeBase) throw new NotFoundError('Knowledge base not found');

  const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100);
  const key = `${chatbotId}/${randomToken(10)}-${safeName}`;
  await getStorage().put(key, file.buffer, file.mimetype);
  const checksum = hashToken(file.buffer.toString('base64'));

  const duplicate = await prisma.knowledgeSource.findFirst({
    where: { knowledgeBaseId: knowledgeBase.id, checksum, deletedAt: null },
  });
  if (duplicate) {
    await getStorage().delete(key);
    throw new BadRequestError('This document has already been uploaded');
  }

  const source = await prisma.knowledgeSource.create({
    data: {
      knowledgeBaseId: knowledgeBase.id,
      type: 'DOCUMENT',
      name: file.originalname,
      mimeType: file.mimetype,
      fileSize: file.size,
      storageKey: key,
      checksum,
      status: 'queued',
    },
  });
  await recordKnowledgeUsage(userId, chatbotId, 'documents', 1);
  enqueue(() => processKnowledgeSource(source.id));
  return { id: source.id, status: 'queued' };
}

async function recordKnowledgeUsage(userId: string, chatbotId: string, kind: 'documents' | 'pages', count: number) {
  const periodStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
  const sub = await prisma.subscription.findFirst({ where: { userId, status: { in: ['active', 'past_due'] } }, orderBy: { createdAt: 'desc' } });
  await prisma.usageRecord.upsert({
    where: { chatbotId_periodStart: { chatbotId, periodStart } },
    create: { chatbotId, userId, subscriptionId: sub?.id, periodStart, [kind]: count },
    update: { [kind]: { increment: count } },
  });
}

export async function indexPendingSources(chatbotId: string, type?: KnowledgeSourceType): Promise<void> {
  const knowledgeBase = await prisma.knowledgeBase.findUnique({ where: { chatbotId }, select: { id: true } });
  if (!knowledgeBase) return;
  const sources = await prisma.knowledgeSource.findMany({
    where: { knowledgeBaseId: knowledgeBase.id, status: { in: ['queued', 'failed'] }, deletedAt: null, ...(type ? { type } : {}) },
    select: { id: true },
  });
  for (const source of sources) await processKnowledgeSource(source.id);
}

/** Chunks a source, generates optional embeddings, and replaces its chunks atomically. */
export async function processKnowledgeSource(sourceId: string): Promise<void> {
  const source = await prisma.knowledgeSource.findUnique({
    where: { id: sourceId },
    include: { knowledgeBase: { include: { chatbot: { select: { id: true, ownerId: true, aiConfig: true } } } } },
  });
  if (!source || source.status === 'ready') return;

  await prisma.knowledgeSource.update({ where: { id: sourceId }, data: { status: 'processing' } });

  try {
    let text: string;
    if (source.type === 'DOCUMENT') {
      if (!source.storageKey) throw new Error('Document file is missing');
      const buffer = await getStorage().get(source.storageKey);
      text = await extractDocumentText(buffer, source.mimeType ?? 'text/plain', source.name);
    } else {
      const metadata = source.metadata as { content?: string } | null;
      text = metadata?.content ?? '';
    }
    if (!text.trim()) throw new Error('No readable content found');

    const chunks = chunkText(text);
    if (!chunks.length) throw new Error('Content could not be split into chunks');

    const aiConfig = (source.knowledgeBase.chatbot.aiConfig ?? {}) as Record<string, unknown>;
    const embeddingModel = String(aiConfig.embeddingModel ?? 'text-embedding-3-small');
    let embeddings: number[][] = [];
    try {
      if (getVectorStore().name !== 'mysql-fulltext' && embeddingModel) {
        for (let i = 0; i < chunks.length; i += 16) {
          const batch = chunks.slice(i, i + 16);
          const vectors = await getAiProvider().embed(batch.map((chunk) => chunk.content));
          embeddings.push(...vectors);
        }
      }
    } catch (error) {
      logger.warn({ err: error, sourceId }, 'Embedding generation failed; using keyword retrieval only');
      embeddings = [];
    }

    const vectorPoints = chunks.map((chunk, index) => ({
      id: randomUUID(),
      knowledgeBaseId: source.knowledgeBaseId,
      sourceId: source.id,
      chunkIndex: chunk.index,
      title: source.name,
      content: chunk.content,
      embedding: embeddings[index] ?? [],
    }));

    await prisma.$transaction([
      prisma.knowledgeChunk.deleteMany({ where: { sourceId } }),
      prisma.knowledgeChunk.createMany({
        data: chunks.map((chunk, index) => ({
          id: vectorPoints[index].id,
          knowledgeBaseId: source.knowledgeBaseId,
          sourceId,
          chunkIndex: chunk.index,
          title: source.name,
          content: chunk.content,
          tokenCount: Math.ceil(chunk.content.length / 4),
          embedding: embeddings[index] ? (embeddings[index] as Prisma.InputJsonValue) : Prisma.JsonNull,
        })),
      }),
      prisma.knowledgeSource.update({
        where: { id: sourceId },
        data: {
          status: 'ready',
          chunkCount: chunks.length,
          lastIndexedAt: new Date(),
          errorMessage: null,
        },
      }),
    ]);
    if (getVectorStore().name !== 'mysql-fulltext') {
      try {
        await getVectorStore().remove([sourceId]);
        await getVectorStore().upsert(vectorPoints.filter((point) => point.embedding.length > 0));
      } catch (error) {
        logger.warn({ err: error, sourceId }, 'Vector indexing failed; MySQL chunks remain available');
      }
    }
    logger.info({ sourceId, chunks: chunks.length }, 'Knowledge source indexed');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await prisma.knowledgeSource.update({
      where: { id: sourceId },
      data: { status: 'failed', errorMessage: message, retryCount: { increment: 1 } },
    });
    logger.error({ err: error, sourceId }, 'Knowledge indexing failed');
  }
}

export async function retrySource(userId: string, sourceId: string): Promise<void> {
  await ownedSource(userId, sourceId);
  await prisma.knowledgeSource.update({ where: { id: sourceId }, data: { status: 'queued', errorMessage: null } });
  enqueue(() => processKnowledgeSource(sourceId));
}

export async function reindexAll(userId: string, chatbotId: string): Promise<number> {
  await findOwnedChatbot(userId, chatbotId);
  const knowledgeBase = await prisma.knowledgeBase.findUnique({ where: { chatbotId }, select: { id: true } });
  if (!knowledgeBase) return 0;
  const sources = await prisma.knowledgeSource.findMany({
    where: { knowledgeBaseId: knowledgeBase.id, deletedAt: null },
    select: { id: true },
  });
  for (const source of sources) {
    await prisma.knowledgeSource.update({ where: { id: source.id }, data: { status: 'queued' } });
    enqueue(() => processKnowledgeSource(source.id));
  }
  return sources.length;
}

export async function deleteSource(userId: string, sourceId: string): Promise<void> {
  const source = await ownedSource(userId, sourceId);
  await getVectorStore().remove([source.id]);
  await prisma.knowledgeChunk.deleteMany({ where: { sourceId } });
  if (source.storageKey) await getStorage().delete(source.storageKey);
  await prisma.knowledgeSource.update({ where: { id: sourceId }, data: { deletedAt: new Date(), status: 'failed' } });
}

export async function getSourceForDownload(userId: string, sourceId: string): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const source = await ownedSource(userId, sourceId);
  if (!source.storageKey) throw new NotFoundError('This source has no stored file');
  return {
    name: source.name,
    mimeType: source.mimeType ?? 'application/octet-stream',
    buffer: await getStorage().get(source.storageKey),
  };
}

/** Use the installed site's home page for branding, scoped to this chatbot. */
export async function getWebsiteProfile(chatbotId: string, hostname: string) {
  if (!hostname || hostname.includes(':')) return null;
  const urls = ['https:', 'http:'].flatMap((scheme) =>
    [hostname, 'www.' + hostname].map((host) => scheme + '//' + host + '/'),
  );
  const scope = { knowledgeBase: { chatbotId }, type: 'WEBSITE' as const, status: 'ready' as const, deletedAt: null };
  const homepages = await prisma.knowledgeSource.findMany({
    where: {
      ...scope,
      OR: [{ sourceUrl: { in: urls } }, { metadata: { path: '$.homepageHost', equals: hostname } }],
    },
    orderBy: { lastIndexedAt: 'desc' },
    select: { metadata: true, sourceUrl: true },
  });
  const hasBrandedHomepage = homepages.some(({ metadata }) =>
    metadata && typeof metadata === 'object' && !Array.isArray(metadata) && typeof metadata.siteName === 'string' && metadata.siteName.trim(),
  );
  // Some existing indexes start from an inner page or a localized path.
  const brandedPages = hasBrandedHomepage ? [] : await prisma.knowledgeSource.findMany({
    where: {
      ...scope,
      OR: urls.map((url) => ({ sourceUrl: { startsWith: url } })),
      NOT: { metadata: { path: '$.siteName', equals: '' } },
    },
    orderBy: { lastIndexedAt: 'desc' },
    take: 12,
    select: { metadata: true, sourceUrl: true },
  });
  const sources = hasBrandedHomepage ? homepages : [...brandedPages.filter(({ metadata }) =>
    metadata && typeof metadata === 'object' && !Array.isArray(metadata) && typeof metadata.siteName === 'string' && metadata.siteName.trim(),
  ), ...homepages];
  for (const { metadata, sourceUrl } of sources) {
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) continue;
    const siteName = typeof metadata.siteName === 'string' ? metadata.siteName : undefined;
    const description = typeof metadata.description === 'string' ? metadata.description.slice(0, 1200) : undefined;
    const languages = Array.isArray(metadata.languages)
      ? metadata.languages.filter((language): language is string => typeof language === 'string')
      : [];
    const offerings = Array.isArray(metadata.offerings)
      ? metadata.offerings.filter((offering): offering is string => typeof offering === 'string')
      : [];
    const organizationType = typeof metadata.organizationType === 'string' ? metadata.organizationType : undefined;
    if (siteName || description || languages.length || offerings.length || organizationType) {
      return { siteName, description, languages, offerings, organizationType, sourceUrl };
    }
  }
  return null;
}

export async function searchKnowledge(chatbotId: string, query: string, topK = 5, websiteHost?: string, websiteOnly = Boolean(websiteHost), includeSharedKnowledge = false): Promise<SearchHit[]> {
  const knowledgeBase = await prisma.knowledgeBase.findUnique({ where: { chatbotId }, select: { id: true } });
  if (!knowledgeBase) return [];
  const sources = await prisma.knowledgeSource.findMany({
    where: { knowledgeBaseId: knowledgeBase.id, deletedAt: null, status: 'ready' },
    select: { id: true, sourceUrl: true, type: true },
  });
  const eligible = sources.filter((source) => {
    if (!websiteOnly) return true;
    if (source.type !== 'WEBSITE') return includeSharedKnowledge;
    if (!websiteHost) return true;
    try {
      return canonicalHost(new URL(source.sourceUrl ?? '').hostname) === websiteHost;
    } catch {
      return false;
    }
  });
  if (!eligible.length) return [];
  const urls = new Map(eligible.map((source) => [source.id, source.sourceUrl]));
  const store = getVectorStore();
  let embedding: number[] | undefined;
  if (store.name !== 'mysql-fulltext') {
    try {
      embedding = (await getAiProvider().embed([query]))[0];
    } catch (error) {
      logger.warn({ err: error }, 'Query embedding failed');
    }
  }
  const search = { knowledgeBaseId: knowledgeBase.id, sourceIds: [...urls.keys()], query, topK };
  let hits: SearchHit[];
  if (store.name === 'mysql-fulltext') {
    hits = await store.search(search);
  } else {
    const vectorHits = await store.search({ ...search, embedding }).catch((error) => {
      logger.warn({ err: error }, 'Vector search failed; trying MySQL retrieval');
      return [];
    });
    const chunks = vectorHits.length ? await prisma.knowledgeChunk.findMany({
      where: {
        knowledgeBaseId: knowledgeBase.id,
        sourceId: { in: search.sourceIds },
        id: { in: vectorHits.map((hit) => hit.chunkId) },
      },
      select: { id: true, sourceId: true, title: true, content: true },
    }) : [];
    const byId = new Map(chunks.map((chunk) => [chunk.id, chunk]));
    hits = vectorHits.flatMap((hit) => {
      const chunk = byId.get(hit.chunkId);
      return chunk ? [{ ...chunk, chunkId: chunk.id, score: hit.score }] : [];
    });
    if (!hits.length) hits = await new MySqlFullTextStore().search(search);
  }
  return hits.filter((hit) => urls.has(hit.sourceId))
    .map((hit) => ({ ...hit, sourceUrl: urls.get(hit.sourceId) ?? null }));
}
