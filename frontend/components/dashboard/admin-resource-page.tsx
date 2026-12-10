'use client';

import type { ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable, type Column } from '@/components/ui/table';
import { Spinner } from '@/components/ui/spinner';
import { useApi } from '@/hooks/use-api';

export function AdminResourcePage<T>({
  title,
  description,
  endpoint,
  columns,
  keyOf,
  actions,
  headerActions,
  empty = 'No records found.',
}: {
  title: string;
  description?: string;
  endpoint: string;
  columns: Array<Column<T>>;
  keyOf?: (row: T, index: number) => string;
  actions?: (row: T, refresh: () => void) => ReactNode;
  headerActions?: (refresh: () => void) => ReactNode;
  empty?: string;
}) {
  const { data, loading, error, refetch } = useApi<T[]>(endpoint);
  const refresh = () => { void refetch(); };

  const allColumns: Array<Column<T>> = actions
    ? [...columns, {
        key: '__actions',
        label: 'Actions',
        render: (row: T) => <div className="flex flex-wrap items-center gap-2">{actions(row, refresh)}</div>,
      }]
    : columns;

  return (
    <>
      <PageHeader
        title={title}
        description={description}
        actions={<>
          {headerActions ? headerActions(refresh) : null}
          <Button variant="outline" size="sm" onClick={refresh} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>
        </>}
      />
      {error ? <Alert tone="error" title="Could not load records">{error}</Alert> : null}
      <Card className="overflow-hidden">
        {loading ? <div className="p-8"><Spinner label="Loading records…" /></div> : (
          <DataTable columns={allColumns} rows={data ?? []} keyOf={keyOf} empty={empty} />
        )}
      </Card>
    </>
  );
}
