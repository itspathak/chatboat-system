import { ProgressBar } from '@/components/ui/progress';
import { formatNumber, formatPercent } from '@/lib/format';
import type { PlanLimits, UsageData } from '@/types';

export function UsageBars({ currentPeriod, limits }: { currentPeriod: UsageData['currentPeriod']; limits: PlanLimits | null }) {
  const rows = [
    { label: 'Messages', used: currentPeriod.messages, limit: limits?.messages },
    { label: 'Tokens', used: currentPeriod.tokens, limit: limits?.tokens },
    { label: 'Documents', used: currentPeriod.documents, limit: limits?.documents },
    { label: 'Crawled pages', used: currentPeriod.pages, limit: limits?.pages },
  ];

  return (
    <div className="space-y-4">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-200">{row.label}</span>
            <span className="text-slate-500 dark:text-slate-400">
              {formatNumber(row.used)} {row.limit !== undefined && row.limit !== null ? `/ ${formatNumber(row.limit)}` : ''}
            </span>
          </div>
          <ProgressBar value={formatPercent(row.used, row.limit ?? null)} />
        </div>
      ))}
    </div>
  );
}
