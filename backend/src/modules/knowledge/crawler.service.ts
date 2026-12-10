import net from 'node:net';
import { Prisma } from '@prisma/client';
import { lookup } from 'node:dns/promises';
import { createHash } from 'node:crypto';
import robotsParser from 'robots-parser';
import * as cheerio from 'cheerio';
import ts from 'typescript';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { BadRequestError, NotFoundError } from '../../utils/errors';
import { isAdminScope } from '../../middleware/scope';
import { enqueue } from '../../jobs/queue';
import { extractHtmlText } from '../../services/text/extract';
import { canonicalHost, findOwnedChatbot } from '../chatbots/chatbot.service';

const USER_AGENT = 'ChatbotSaaSBot/1.0 (+https://example.com/bot)';

/** Code-like fragments that should never become knowledge text when reading a JS bundle. */
const NON_CONTENT_HINTS = [
  'aria-', 'data-', 'class', 'href', 'src', 'width', 'height', 'padding', 'margin',
  'background', 'border', 'color:', 'display', 'flex', 'grid', 'gap:', 'opacity',
  'position', 'absolute', 'relative', 'overflow', 'transition', 'animation', 'font-',
  'text-', 'align-', 'justify-', 'cursor', 'pointer-events', 'box-shadow', 'z-index',
  'object-fit', 'white-space', 'transform', 'border-radius', 'font-size', 'line-height',
  'react router', 'unexpected application error', 'invalid redirect', 'prop on your route',
  'useformaction', 'cannot be retrieved',
];

function looksLikeContent(value: string): boolean {
  const text = value.trim();
  if (text.length < 8 || text.length > 500) return false;
  const contact = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text) || /^\+?\d[\d()\s-]{6,}\d$/.test(text);
  if (!contact && !/\s/.test(text)) return false;
  if (/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s+\-]+$/.test(text)) return false; // SVG path data
  if (/[{}=>`$]/.test(text)) return false;
  if (/https?:\/\/|www\./i.test(text)) return false;
  if (/\.(js|css|png|jpe?g|svg|webp|woff2?|ttf|ico)(\?|$)/i.test(text)) return false;
  const lower = text.toLowerCase();
  if (NON_CONTENT_HINTS.some((hint) => lower.includes(hint))) return false;
  if (contact) return true;
  return text.replace(/[^A-Za-z]/g, '').length >= 6;
}

/** Client-rendered sites (React/Vue/etc.) often return an empty <div id="root">.
 *  Their copy still exists as string literals in the same-origin JS bundle, so read it there. */
async function extractSpaText(html: string, url: URL): Promise<{ text: string; routes: string[] }> {
  const $ = cheerio.load(html);
  const base = extractHtmlText(html);
  const parts = [base.title, base.description].filter(Boolean) as string[];
  const routes = new Set<string>();
  const scripts = $('script[src]')
    .map((_index, element) => {
      try {
        const scriptUrl = new URL($(element).attr('src')!, url);
        return scriptUrl.origin === url.origin ? scriptUrl.toString() : null;
      } catch {
        return null;
      }
    })
    .get()
    .filter((value): value is string => Boolean(value))
    .slice(0, 5);

  for (const src of scripts) {
    try {
      const { response } = await safeFetch(src);
      if (!response.ok) continue;
      const source = ts.createSourceFile(
        'bundle.js',
        await response.text(),
        ts.ScriptTarget.ES2022,
        true,
        ts.ScriptKind.JS,
      );
      const found: string[] = [];
      const visit = (node: ts.Node): void => {
        if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
          const value = node.text.trim();
          // React/Vue routers keep page paths in string literals (e.g. to:`/case-studies`).
          if (/^\/[a-z][\w\-/]{1,60}$/i.test(value) && !/\.(js|css|png|svg|ico)$/i.test(value)) {
            routes.add(value);
          } else if (looksLikeContent(value)) {
            found.push(value);
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(source);
      parts.push(...found);
    } catch (error) {
      logger.debug({ err: error, url: src }, 'JS bundle extraction failed');
    }
  }

  return { text: [...new Set(parts)].join('\n').slice(0, 60_000), routes: [...routes] };
}

async function crawlerSetting(key: string, fallback: number): Promise<number> {
  const setting = await prisma.adminSetting.findUnique({ where: { key } });
  const value = setting?.value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return fallback;
}

async function crawlerConfig(): Promise<{ maxPages: number; maxDepth: number; delayMs: number }> {
  const [maxPages, maxDepth, delayMs] = await Promise.all([
    crawlerSetting('crawler.maxPages', env.crawlerMaxPages),
    crawlerSetting('crawler.maxDepth', env.crawlerMaxDepth),
    crawlerSetting('crawler.requestDelayMs', env.crawlerDelayMs),
  ]);
  return { maxPages, maxDepth, delayMs };
}

function ipVersion(ip: string): number {
  return net.isIP(ip);
}

function isPrivateIp(ip: string): boolean {
  if (ip.startsWith('::ffff:')) return isPrivateIp(ip.slice(7));
  if (ipVersion(ip) === 4) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true; // includes cloud metadata 169.254.169.254
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 192 && (b === 0 || b === 2)) return true;
    if (a === 198 && (b === 18 || b === 19 || b === 51 || b === 100)) return true;
    if (a === 203 && b === 0 && parts[2] === 113) return true;
    return false;
  }
  if (ipVersion(ip) === 6) {
    const lower = ip.toLowerCase();
    return (
      lower === '::1' ||
      lower === '::' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe8') ||
      lower.startsWith('fe9') ||
      lower.startsWith('fea') ||
      lower.startsWith('feb') ||
      lower.startsWith('2001:db8')
    );
  }
  return true;
}

export function parsePublicUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new BadRequestError('Invalid website URL');
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new BadRequestError('Only http and https URLs are allowed');
  if (url.username || url.password) throw new BadRequestError('URLs with credentials are not allowed');
  if (url.port && !['80', '443'].includes(url.port)) throw new BadRequestError('Non-standard ports are not allowed');
  return url;
}

export async function assertPublicUrl(raw: string): Promise<URL> {
  const url = parsePublicUrl(raw);
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  if (ipVersion(hostname)) {
    if (isPrivateIp(hostname)) throw new BadRequestError('Private or internal addresses are not allowed');
    return url;
  }
  const addresses = await lookup(hostname, { all: true }).catch(() => {
    throw new BadRequestError('Website hostname could not be resolved');
  });
  if (!addresses.length || addresses.some((address) => isPrivateIp(address.address))) {
    throw new BadRequestError('Private or internal addresses are not allowed');
  }
  return url;
}

async function safeFetch(rawUrl: string, maxRedirects = 5): Promise<{ response: Response; url: URL }> {
  let current = new URL(rawUrl);
  const sourceHost = canonicalHost(current.hostname);
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    if (canonicalHost(current.hostname) !== sourceHost) throw new BadRequestError('Redirect leaves the website domain');
    await assertPublicUrl(current.toString());
    const response = await fetch(current, {
      redirect: 'manual',
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xml,text/xml,*/*' },
      signal: AbortSignal.timeout(env.crawlerTimeoutMs),
    });
    if ([301, 302, 303, 307, 308].includes(response.status) && response.headers.get('location')) {
      current = new URL(response.headers.get('location')!, current);
      continue;
    }
    return { response, url: current };
  }
  throw new BadRequestError('Too many redirects');
}

async function readRobots(baseUrl: URL): Promise<ReturnType<typeof robotsParser>> {
  try {
    const { response } = await safeFetch(`${baseUrl.origin}/robots.txt`);
    if (!response.ok) return robotsParser(`${baseUrl.origin}/robots.txt`, '');
    return robotsParser(`${baseUrl.origin}/robots.txt`, await response.text());
  } catch {
    return robotsParser(`${baseUrl.origin}/robots.txt`, '');
  }
}

async function discoverSitemap(baseUrl: URL): Promise<string[]> {
  const found: string[] = [];
  const queue = [`${baseUrl.origin}/sitemap.xml`, `${baseUrl.origin}/sitemap_index.xml`];
  let checked = 0;
  while (queue.length && checked < 5) {
    const url = queue.shift()!;
    checked += 1;
    try {
      const { response } = await safeFetch(url);
      if (!response.ok) continue;
      const xml = await response.text();
      const $ = cheerio.load(xml, { xmlMode: true });
      $('loc').each((_index, element) => {
        const value = $(element).text().trim();
        if (!value) return;
        try {
          if (canonicalHost(parsePublicUrl(value).hostname) !== canonicalHost(baseUrl.hostname)) return;
        } catch {
          return;
        }
        if (value.endsWith('.xml') && !/\.html?$/.test(value)) queue.push(value);
        else found.push(value);
      });
    } catch (error) {
      logger.debug({ err: error, url }, 'Sitemap discovery failed');
    }
  }
  return [...new Set(found)].slice(0, 200);
}

export async function startCrawl(
  userId: string,
  chatbotId: string,
  rawUrl: string,
  options: { maxPages?: number; maxDepth?: number; pageUrls?: string[]; reuseActiveDomainJob?: boolean } = {},
): Promise<{ jobId: string; status: string }> {
  const bot = await findOwnedChatbot(userId, chatbotId);
  const url = await assertPublicUrl(rawUrl);
  const config = await crawlerConfig();
  const data = {
    chatbotId: bot.id,
    baseUrl: url.toString(),
    maxPages: Math.min(200, Math.max(1, options.maxPages ?? config.maxPages)),
    maxDepth: Math.min(6, Math.max(0, options.maxDepth ?? config.maxDepth)),
    config: options.pageUrls?.length ? { pageUrls: options.pageUrls } : undefined,
  };
  if (options.reuseActiveDomainJob) {
    const host = canonicalHost(url.hostname);
    const { job, created } = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT id FROM Chatbot WHERE id = ${bot.id} FOR UPDATE`);
      const active = await tx.crawlJob.findMany({
        where: { chatbotId: bot.id, status: { in: ['queued', 'running'] } },
      });
      const existing = active.find((candidate) => {
        const config = candidate.config as { pageUrls?: string[] } | null;
        return !config?.pageUrls?.length && canonicalHost(new URL(candidate.baseUrl).hostname) === host;
      });
      if (existing) return { job: existing, created: false };
      return { job: await tx.crawlJob.create({ data }), created: true };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
    if (created) enqueue(() => runCrawlJob(job.id));
    return { jobId: job.id, status: job.status };
  }
  const job = await prisma.crawlJob.create({ data });
  enqueue(() => runCrawlJob(job.id));
  return { jobId: job.id, status: job.status };
}

export async function getCrawlJob(userId: string, jobId: string) {
  const job = await prisma.crawlJob.findFirst({
    where: { id: jobId, chatbot: { deletedAt: null, ...(isAdminScope() ? {} : { ownerId: userId }) } },
  });
  if (!job) throw new NotFoundError('Crawl job not found');
  return job;
}

export async function retryFailedPages(userId: string, chatbotId: string, jobId: string): Promise<{ jobId: string; status: string }> {
  const job = await getCrawlJob(userId, jobId);
  await findOwnedChatbot(userId, chatbotId);
  if (job.chatbotId !== chatbotId) throw new NotFoundError('Crawl job not found');
  const failed = await prisma.crawledPage.findMany({
    where: { jobId, status: 'failed' },
    select: { url: true },
  });
  if (!failed.length) throw new BadRequestError('This job has no failed pages');
  return startCrawl(userId, chatbotId, job.baseUrl, {
    pageUrls: failed.map((page) => page.url),
    maxPages: failed.length,
    maxDepth: 0,
  });
}

export async function listCrawlJobs(userId: string, chatbotId?: string) {
  return prisma.crawlJob.findMany({
    where: {
      ...(chatbotId ? { chatbotId } : {}),
      ...(chatbotId || isAdminScope() ? {} : { chatbot: { ownerId: userId } }),
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
}

export async function retryCrawlJob(userId: string, jobId: string): Promise<void> {
  await getCrawlJob(userId, jobId);
  await prisma.crawlJob.update({
    where: { id: jobId },
    data: { status: 'queued', error: null, pagesCrawled: 0, pagesFailed: 0, finishedAt: null },
  });
  enqueue(() => runCrawlJob(jobId));
}

async function processPage(
  jobId: string,
  chatbotId: string,
  url: URL,
): Promise<{ status: 'crawled' | 'unchanged' | 'skipped'; links: string[] }> {
  const { response, url: finalUrl } = await safeFetch(url.toString());
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('html')) return { status: 'skipped', links: [] };
  const html = await response.text();
  const $ = cheerio.load(html);
  const links: string[] = [];
  $('a[href]').each((_index, element) => {
    try {
      const link = new URL($(element).attr('href')!, finalUrl);
      if (!link.hash) links.push(link.toString());
    } catch {
      // Ignore malformed links.
    }
  });
  const { title, description, text: htmlText, siteName, languages, facts, offerings, organizationType } = extractHtmlText(html);
  let text = htmlText;
  if (text.length < 40) {
    const spaText = await extractSpaText(html, finalUrl);
    if (spaText.text.length > text.length) text = spaText.text;
    for (const route of spaText.routes) {
      const routeUrl = new URL(route, url.origin);
      if (!routeUrl.hash) links.push(routeUrl.toString());
    }
  }
  text = [...new Set([title, description, ...facts, text].filter(Boolean))].join('\n');
  if (text.length < 12) return { status: 'skipped', links };
  const checksum = createHash('sha256').update(text).digest('hex');

  const knowledgeBase = await prisma.knowledgeBase.findUnique({ where: { chatbotId }, select: { id: true } });
  if (!knowledgeBase) throw new Error('Knowledge base missing');

  // SPA routes can return identical HTML for every page. Key the dedupe on the
  // URL as well so each page keeps its own link while repeated crawls of the
  // same URL still avoid duplicate sources.
  const metadata = {
    title, description, siteName, languages, offerings, organizationType, content: text,
    ...(url.pathname === '/' && !url.search ? { homepageHost: canonicalHost(url.hostname) } : {}),
  } as Record<string, unknown>;
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw(Prisma.sql`SELECT id FROM KnowledgeBase WHERE id = ${knowledgeBase.id} FOR UPDATE`);
    const existing = await tx.knowledgeSource.findFirst({
      where: { knowledgeBaseId: knowledgeBase.id, type: 'WEBSITE', sourceUrl: { in: [finalUrl.toString(), url.toString()] }, deletedAt: null },
      select: { id: true, checksum: true, status: true, metadata: true },
    });

    const page = await tx.crawledPage.create({
      data: { jobId, url: finalUrl.toString(), title: title.slice(0, 512), status: 'ready', httpStatus: response.status, checksum },
    });

    if (existing) {
      // Re-crawls must refresh changed website content instead of permanently
      // skipping the page because a row from the first crawl already exists.
      const oldMetadata = existing.metadata;
      const homepageHost = metadata.homepageHost ??
        (oldMetadata && typeof oldMetadata === 'object' && !Array.isArray(oldMetadata) ? oldMetadata.homepageHost : undefined);
      const contentChanged = existing.checksum !== checksum;
      const shouldReindex = contentChanged || existing.status === 'failed' || existing.status === 'queued';
      await tx.knowledgeSource.update({
        where: { id: existing.id },
        data: {
          name: (title || url.hostname).slice(0, 255),
          checksum,
          metadata: { ...metadata, ...(typeof homepageHost === 'string' ? { homepageHost } : {}), crawledPageId: page.id } as never,
          ...(shouldReindex
            ? { status: 'queued', errorMessage: null, lastIndexedAt: null }
            : {}),
        },
      });
      return { status: shouldReindex ? 'crawled' : 'unchanged', links };
    }

    await tx.knowledgeSource.create({
      data: {
        knowledgeBaseId: knowledgeBase.id,
        type: 'WEBSITE',
        name: (title || url.hostname).slice(0, 255),
        sourceUrl: finalUrl.toString(),
        checksum,
        status: 'queued',
        metadata: { ...metadata, crawledPageId: page.id } as never,
      },
    });
    return { status: 'crawled', links };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export async function runCrawlJob(jobId: string): Promise<void> {
  const job = await prisma.crawlJob.findUnique({ where: { id: jobId } });
  if (!job || ['completed', 'failed'].includes(job.status)) return;
  await prisma.crawlJob.update({ where: { id: jobId }, data: { status: 'running', startedAt: job.startedAt ?? new Date() } });

  const baseUrl = parsePublicUrl(job.baseUrl);
  const robots = await readRobots(baseUrl);
  const manualUrls = ((job.config as { pageUrls?: string[] } | null)?.pageUrls ?? []).filter(Boolean);
  const sitemapUrls = manualUrls.length ? [] : await discoverSitemap(baseUrl);
  const queue: { url: string; depth: number }[] = [
    ...manualUrls.map((url) => ({ url, depth: 0 })),
    ...(manualUrls.length ? [] : [{ url: job.baseUrl, depth: 0 }]),
    ...sitemapUrls.map((url) => ({ url, depth: 0 })),
  ];
  const seen = new Set<string>();
  let visited = 0;
  let crawled = 0;
  let failed = 0;

  while (queue.length && visited < job.maxPages) {
    const item = queue.shift()!;
    const key = item.url.split('#')[0];
    if (seen.has(key)) continue;
    seen.add(key);

    try {
      const url = parsePublicUrl(key);
      if (canonicalHost(url.hostname) !== canonicalHost(baseUrl.hostname)) continue;
      if (!robots.isAllowed(url.toString(), USER_AGENT)) continue;
      visited += 1;
      const result = await processPage(jobId, job.chatbotId, url);
      if (result.status !== 'skipped') crawled += 1;
      if (item.depth < job.maxDepth) {
        for (const link of result.links) {
          try {
            if (canonicalHost(new URL(link).hostname) === canonicalHost(baseUrl.hostname)) queue.push({ url: link, depth: item.depth + 1 });
          } catch {
            // Ignore malformed links.
          }
        }
      }
      await prisma.crawlJob.update({ where: { id: jobId }, data: { pagesCrawled: crawled, pagesFailed: failed } });
      const { delayMs } = await crawlerConfig();
      if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
    } catch (error) {
      failed += 1;
      await prisma.crawledPage.create({
        data: { jobId, url: key, status: 'failed', error: error instanceof Error ? error.message : String(error) },
      }).catch(() => undefined);
      logger.warn({ err: error, url: key }, 'Page crawl failed');
    }
  }

  // Index website sources created during this crawl.
  const { indexPendingSources } = await import('./knowledge.service');
  await indexPendingSources(job.chatbotId, 'WEBSITE');


  await prisma.crawlJob.update({
    where: { id: jobId },
    data: {
      status: crawled > 0 ? (failed > 0 ? 'partially_completed' : 'completed') : 'failed',
      pagesCrawled: crawled,
      pagesFailed: failed,
      error: crawled > 0 ? null : 'No pages could be imported. Check robots.txt and site accessibility.',
      finishedAt: new Date(),
    },
  });
}
