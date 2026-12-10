import { createApp } from './app';
import { assertProductionSecrets, env } from './config/env';
import { connectDatabase, disconnectDatabase } from './config/database';
import { logger } from './config/logger';
import { resumePendingJobs } from './jobs/queue';
import { startRetentionScheduler } from './jobs/retention';

async function main(): Promise<void> {
  assertProductionSecrets();
  await connectDatabase();
  await resumePendingJobs();
  startRetentionScheduler();

  const server = createApp().listen(env.port, () => {
    logger.info({ port: env.port, apiUrl: env.apiUrl }, 'Chatbot SaaS API started');
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down');
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void main().catch((error) => {
  logger.fatal({ err: error }, 'Failed to start API');
  process.exit(1);
});
