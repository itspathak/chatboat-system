'use client';

import { Badge } from '@/components/ui/badge';
import { AdminResourcePage } from '@/components/dashboard/admin-resource-page';
import { formatDate } from '@/lib/format';
import type { AdminRow } from '@/types';

export default function AdminBusinessesPage() {
  return (
    <AdminResourcePage<AdminRow>
      title="Businesses"
      description="Customer businesses and their owners."
      endpoint="/admin/businesses"
      keyOf={(row) => String(row.id)}
      columns={[
        { key: 'name', label: 'Name', render: (row) => <span className="font-medium">{row.name}</span> },
        { key: 'category', label: 'Category', render: (row) => <Badge>{row.category}</Badge> },
        { key: 'owner', label: 'Owner', render: (row) => row.owner?.email ?? '—' },
        { key: 'websiteUrl', label: 'Website', render: (row) => row.websiteUrl || '—' },
        { key: 'createdAt', label: 'Created', render: (row) => formatDate(row.createdAt) },
      ]}
    />
  );
}
