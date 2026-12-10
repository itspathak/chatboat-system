import { cn } from '@/lib/utils';

export function ProgressBar({ value, className, color = 'brand' }: { value: number; className?: string; color?: 'brand' | 'green' | 'amber' | 'red' }) {
  const clamped = Math.max(0, Math.min(100, value));
  const colors = {
    brand: 'bg-brand-600',
    green: 'bg-emerald-500',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
  };
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700', className)} role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full rounded-full transition-all duration-500', colors[color])} style={{ width: `${clamped}%` }} />
    </div>
  );
}
