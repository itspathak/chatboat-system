import { logger } from '../../config/logger';
import { normalizeDomainInput } from '../chatbots/chatbot.validation';
import { startCrawl } from './crawler.service';

const LOCAL_HOSTS = /^(localhost|127\.0\.0\.1|::1|\[::1\])$/i;

/**
 * Adds a verified/real domain as website knowledge for a chatbot. Localhost is skipped
 * because it has no public DNS record and must never be fetched from this server.
 * Failures are logged but never block saving the domain itself.
 */
export function trainFromDomain(userId: string, chatbotId: string, domain: string): void {
  const host = normalizeDomainInput(domain);
  if (!host || LOCAL_HOSTS.test(host) || (!host.includes('.') && host !== 'localhost')) return;

  const options = { reuseActiveDomainJob: true };
  void startCrawl(userId, chatbotId, `https://${host}`, options)
    .catch(() => startCrawl(userId, chatbotId, `https://www.${host}`, options))
    .then(({ jobId }) => {
      logger.info({ jobId, chatbotId, domain: host }, 'Website training started from domain');
    })
    .catch((error) => {
      logger.warn({ err: error, chatbotId, domain: host }, 'Website training could not be started');
    });
}
