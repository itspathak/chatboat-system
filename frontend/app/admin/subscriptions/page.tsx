'use client';

import { Badge, toneForStatus } from '@/components/ui/badge';
import { AdminResourcePage } from '@/components/dashboard/admin-resource-page';
import { formatCurrency, formatDate } from '@/lib/format';
import type { AdminRow } from '@/types';

export default function AdminSubscriptionsPage() {
  return (
    <AdminResourcePage<AdminRow>
      title="Subscriptions"
      description="Subscription records across every tenant."
      endpoint="/admin/subscriptions"
      keyOf={(row) => String(row.id)}
      columns={[
        { key: 'user', label: 'Customer', render: (row) => <div><p className="font-medium">{row.user?.name ?? '—'}</p><p className="text-xs text-slate-400">{row.user?.email ?? ''}</p></div> },
        { key: 'plan', label: 'Plan', render: (row) => row.plan?.name ?? '—' },
        { key: 'cycle', label: 'Cycle', render: (row) => row.plan?.billingCycle ?? '—' },
        { key: 'price', label: 'Price', render: (row) => row.plan?.price !== undefined ? formatCurrency(row.plan.price, row.currency ?? 'INR') : '—' },
        { key: 'status', label: 'Status', render: (row) => <Badge tone={toneForStatus(String(row.status))}>{row.status}</Badge> },
        { key: 'periodEnd', label: 'Period ends', render: (row) => formatDate(row.currentPeriodEnd) },
        { key: 'createdAt', label: 'Created', render: (row) => formatDate(row.createdAt) },
      ]}
    />
  );
}
