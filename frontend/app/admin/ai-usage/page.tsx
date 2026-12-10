'use client';

import { AdminResourcePage } from '@/components/dashboard/admin-resource-page';
import { formatCurrency, formatDate, formatNumber } from '@/lib/format';
import type { AdminRow } from '@/types';

export default function AdminAiUsagePage() {
  return (
    <AdminResourcePage<AdminRow>
      title="AI usage"
      description="Token consumption and estimated cost per chatbot and period."
      endpoint="/admin/ai-usage"
      keyOf={(row) => String(row.id)}
      columns={[
        { key: 'chatbot', label: 'Chatbot', render: (row) => row.chatbot?.name ?? '—' },
        { key: 'user', label: 'Customer', render: (row) => row.user?.email ?? '—' },
        { key: 'messages', label: 'Messages', render: (row) => formatNumber(row.messages) },
        { key: 'tokens', label: 'Tokens', render: (row) => formatNumber(Number(row.tokensIn ?? 0) + Number(row.tokensOut ?? 0)) },
        { key: 'documents', label: 'Documents', render: (row) => formatNumber(row.documents) },
        { key: 'pages', label: 'Pages', render: (row) => formatNumber(row.pages) },
        { key: 'cost', label: 'Est. cost', render: (row) => formatCurrency(row.estimatedCost, 'USD') },
        { key: 'updatedAt', label: 'Updated', render: (row) => formatDate(row.updatedAt, true) },
      ]}
    />
  );
}
