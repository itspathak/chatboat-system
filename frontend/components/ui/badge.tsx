import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export type BadgeTone = 'brand' | 'green' | 'amber' | 'red' | 'slate' | 'blue';

const tones: Record<BadgeTone, string> = {
  brand: 'bg-brand-50 text-brand-700 ring-brand-600/20 dark:bg-brand-950 dark:text-brand-200 dark:ring-brand-400/20',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950 dark:text-emerald-200 dark:ring-emerald-400/20',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950 dark:text-amber-200 dark:ring-amber-400/20',
  red: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950 dark:text-red-200 dark:ring-red-400/20',
  slate: 'bg-slate-100 text-slate-700 ring-slate-500/20 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-400/20',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-950 dark:text-sky-200 dark:ring-sky-400/20',
};

export function Badge({ tone = 'slate', className, ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset', tones[tone], className)}
      {...props}
    />
  );
}

export function toneForStatus(status: string): BadgeTone {
  const value = status.toLowerCase();
  if (['active', 'ready', 'completed', 'captured', 'verified', 'processed'].includes(value)) return 'green';
  if (['suspended', 'cancelled', 'failed', 'past_due', 'expired'].includes(value)) return 'red';
  if (['pending', 'queued', 'processing', 'running', 'draft', 'partially_completed'].includes(value)) return 'amber';
  return 'slate';
}
