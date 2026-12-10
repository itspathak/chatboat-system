import { prisma } from '../config/database';
import { logger } from '../config/logger';

type Job = () => Promise<void>;

const queue: Job[] = [];
let running = 0;
const CONCURRENCY = 2;

function pump(): void {
  while (running < CONCURRENCY && queue.length > 0) {
    const job = queue.shift();
    if (!job) break;
    running += 1;
    Promise.resolve()
      .then(job)
      .catch((error) => logger.error({ err: error }, 'Background job failed'))
      .finally(() => {
        running -= 1;
        pump();
      });
  }
}

export function enqueue(job: Job): void {
  queue.push(job);
  pump();
}

/** Requeues work interrupted by a restart. For multi-instance deployments, replace this
 *  with a durable queue (BullMQ/Redis) and keep the same job functions. */
export async function resumePendingJobs(): Promise<void> {
  const [sources, crawls] = await Promise.all([
    prisma.knowledgeSource.findMany({
      where: { status: { in: ['queued', 'processing'] }, deletedAt: null },
      select: { id: true },
    }),
    prisma.crawlJob.findMany({
      where: { status: { in: ['queued', 'running'] } },
      select: { id: true },
    }),
  ]);

  if (sources.length) {
    const { processKnowledgeSource } = require('../modules/knowledge/knowledge.service') as typeof import('../modules/knowledge/knowledge.service');
    sources.forEach((source) => enqueue(() => processKnowledgeSource(source.id)));
  }
  if (crawls.length) {
    const { runCrawlJob } = require('../modules/knowledge/crawler.service') as typeof import('../modules/knowledge/crawler.service');
    crawls.forEach((job) => enqueue(() => runCrawlJob(job.id)));
  }
  if (sources.length || crawls.length) {
    logger.info({ sources: sources.length, crawls: crawls.length }, 'Resumed pending background jobs');
  }
}
