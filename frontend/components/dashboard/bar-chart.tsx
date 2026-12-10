export interface BarDatum {
  label: string;
  value: number;
}

export function BarChart({ data, emptyLabel = 'No data for this period.' }: { data: BarDatum[]; emptyLabel?: string }) {
  const max = Math.max(1, ...data.map((item) => item.value));
  if (data.length === 0) {
    return <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">{emptyLabel}</p>;
  }
  return (
    <div className="flex h-56 items-end gap-4">
      {data.map((item) => (
        <div key={item.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{item.value.toLocaleString('en-US')}</span>
          <div className="flex w-full max-w-16 flex-1 items-end rounded-lg bg-slate-100 dark:bg-slate-800">
            <div
              className="w-full rounded-lg bg-brand-500 transition-all duration-500 hover:bg-brand-600"
              style={{ height: `${Math.max(2, (item.value / max) * 100)}%` }}
              title={`${item.label}: ${item.value.toLocaleString('en-US')}`}
            />
          </div>
          <span className="text-center text-xs text-slate-500 dark:text-slate-400">{item.label}</span>
        </div>
      ))}
    </div>
  );
}
