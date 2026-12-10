'use client';

import { Badge, toneForStatus } from '@/components/ui/badge';
import { AdminResourcePage } from '@/components/dashboard/admin-resource-page';
import { formatDate, formatNumber } from '@/lib/format';
import type { AdminRow } from '@/types';

export default function AdminJobsPage() {
  return (
    <div className="space-y-10">
      <AdminResourcePage<AdminRow>
        title="Knowledge jobs"
        description="Indexing status for documents, manual text and FAQ sources."
        endpoint="/admin/knowledge-jobs"
        keyOf={(row) => String(row.id)}
        columns={[
          { key: 'name', label: 'Source', render: (row) => <span className="font-medium">{row.name}</span> },
          { key: 'type', label: 'Type', render: (row) => <Badge>{row.type}</Badge> },
          { key: 'chatbot', label: 'Chatbot', render: (row) => row.knowledgeBase?.chatbot?.name ?? '—' },
          { key: 'owner', label: 'Owner', render: (row) => row.knowledgeBase?.chatbot?.owner?.email ?? '—' },
          { key: 'status', label: 'Status', render: (row) => <Badge tone={toneForStatus(String(row.status))}>{row.status}</Badge> },
          { key: 'chunks', label: 'Chunks', render: (row) => formatNumber(row.chunkCount) },
          { key: 'retries', label: 'Retries', render: (row) => formatNumber(row.retryCount) },
          { key: 'error', label: 'Error', render: (row) => row.errorMessage ? <span className="text-red-600 dark:text-red-400">{row.errorMessage}</span> : '—' },
          { key: 'updatedAt', label: 'Updated', render: (row) => formatDate(row.updatedAt, true) },
        ]}
      />

      <AdminResourcePage<AdminRow>
        title="Crawler jobs"
        description="Website crawl progress across all tenants."
        endpoint="/admin/crawler-jobs"
        keyOf={(row) => String(row.id)}
        columns={[
          { key: 'baseUrl', label: 'Base URL', render: (row) => <span className="font-medium">{row.baseUrl}</span> },
          { key: 'chatbot', label: 'Chatbot', render: (row) => row.chatbot?.name ?? '—' },
          { key: 'owner', label: 'Owner', render: (row) => row.chatbot?.owner?.email ?? '—' },
          { key: 'status', label: 'Status', render: (row) => <Badge tone={toneForStatus(String(row.status))}>{row.status}</Badge> },
          { key: 'progress', label: 'Progress', render: (row) => `${formatNumber(row.pagesCrawled)} / ${formatNumber(row.maxPages)} pages` },
          { key: 'failed', label: 'Failed', render: (row) => formatNumber(row.pagesFailed) },
          { key: 'error', label: 'Error', render: (row) => row.error ? <span className="text-red-600 dark:text-red-400">{row.error}</span> : '—' },
          { key: 'createdAt', label: 'Created', render: (row) => formatDate(row.createdAt, true) },
        ]}
      />
    </div>
  );
}
