'use client';

import { Badge, toneForStatus } from '@/components/ui/badge';
import { AdminResourcePage } from '@/components/dashboard/admin-resource-page';
import { formatCurrency, formatDate } from '@/lib/format';
import type { AdminRow } from '@/types';

export default function AdminPaymentsPage() {
  return (
    <AdminResourcePage<AdminRow>
      title="Payments"
      description="Payment attempts and captured revenue."
      endpoint="/admin/payments"
      keyOf={(row) => String(row.id)}
      columns={[
        { key: 'invoice', label: 'Invoice', render: (row) => row.invoiceNumber ?? '—' },
        { key: 'user', label: 'Customer', render: (row) => row.user?.email ?? '—' },
        { key: 'amount', label: 'Amount', render: (row) => formatCurrency(row.amount, row.currency) },
        { key: 'status', label: 'Status', render: (row) => <Badge tone={toneForStatus(String(row.status))}>{row.status}</Badge> },
        { key: 'method', label: 'Method', render: (row) => row.method ?? '—' },
        { key: 'paidAt', label: 'Paid at', render: (row) => formatDate(row.paidAt ?? row.createdAt, true) },
      ]}
    />
  );
}
