'use client';

import { useRef, useState } from 'react';
import { Badge, toneForStatus } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { AdminResourcePage } from '@/components/dashboard/admin-resource-page';
import { ConfirmDialog } from '@/components/dashboard/confirm-dialog';
import { api, errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { AdminRow } from '@/types';

type Action = { type: 'ACTIVE' | 'SUSPENDED' | 'delete'; bot: AdminRow };

export default function AdminChatbotsPage() {
  const toast = useToast();
  const refreshRef = useRef<() => void>(() => undefined);
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);

  const choose = (next: Action, refresh: () => void) => {
    refreshRef.current = refresh;
    setAction(next);
  };

  const run = async () => {
    if (!action) return;
    setBusy(true);
    try {
      if (action.type === 'delete') {
        await api.delete(`/admin/chatbots/${action.bot.id}`);
        toast.success('Chatbot deleted');
      } else {
        await api.put(`/admin/chatbots/${action.bot.id}/status`, { status: action.type });
        toast.success(action.type === 'ACTIVE' ? 'Chatbot activated' : 'Chatbot suspended');
      }
      setAction(null);
      refreshRef.current();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <AdminResourcePage<AdminRow>
        title="Chatbots"
        description="Every chatbot across all customer accounts."
        endpoint="/admin/chatbots"
        keyOf={(row) => String(row.id)}
        columns={[
          { key: 'name', label: 'Name', render: (row) => <span className="font-medium">{row.name}</span> },
          { key: 'id', label: 'ID', render: (row) => <span className="font-mono text-xs">{row.id}</span> },
          { key: 'owner', label: 'Owner', render: (row) => row.owner?.email ?? '—' },
          { key: 'business', label: 'Business', render: (row) => row.business?.name ?? '—' },
          { key: 'product', label: 'Product', render: (row) => row.product?.name ?? '—' },
          { key: 'status', label: 'Status', render: (row) => <Badge tone={toneForStatus(String(row.status))}>{row.status}</Badge> },
          { key: 'createdAt', label: 'Created', render: (row) => formatDate(row.createdAt) },
        ]}
        actions={(row, refresh) => (
          <>
            {row.status === 'ACTIVE' ? (
              <Button size="sm" variant="ghost" onClick={() => choose({ type: 'SUSPENDED', bot: row }, refresh)}>Suspend</Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => choose({ type: 'ACTIVE', bot: row }, refresh)}>Activate</Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => choose({ type: 'delete', bot: row }, refresh)}>Delete</Button>
          </>
        )}
      />
      <ConfirmDialog
        open={action !== null}
        title={action?.type === 'delete' ? 'Delete chatbot?' : action?.type === 'ACTIVE' ? 'Activate chatbot?' : 'Suspend chatbot?'}
        description={`This action applies to ${action?.bot.name ?? 'this chatbot'} across the platform.`}
        confirmLabel="Apply"
        destructive={action?.type === 'delete'}
        loading={busy}
        onConfirm={() => void run()}
        onClose={() => setAction(null)}
      />
    </>
  );
}
