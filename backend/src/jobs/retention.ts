import { prisma } from '../config/database';
import { logger } from '../config/logger';

/** Deletes conversations older than the configured retention window. Set
 *  `conversation.retentionDays` to 0 in admin settings to disable automatic deletion. */
export async function applyRetentionPolicy(): Promise<void> {
  const setting = await prisma.adminSetting.findUnique({ where: { key: 'conversation.retentionDays' } });
  const raw = setting?.value;
  const days =
    typeof raw === 'number' ? raw : raw && typeof raw === 'object' && 'days' in raw && typeof raw.days === 'number' ? raw.days : 365;
  if (!Number.isFinite(days) || days <= 0) return;
  const cutoff = new Date(Date.now() - days * 86_400_000);
  const result = await prisma.conversation.deleteMany({ where: { createdAt: { lt: cutoff } } });
  if (result.count > 0) logger.info({ deleted: result.count, days }, 'Applied conversation retention policy');
}

export function startRetentionScheduler(): void {
  void applyRetentionPolicy().catch((error) => logger.error({ err: error }, 'Retention cleanup failed'));
  const timer = setInterval(() => {
    void applyRetentionPolicy().catch((error) => logger.error({ err: error }, 'Retention cleanup failed'));
  }, 24 * 60 * 60 * 1000);
  timer.unref();
}
