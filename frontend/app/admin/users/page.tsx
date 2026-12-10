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

type Action = { type: 'ACTIVE' | 'SUSPENDED' | 'delete'; user: AdminRow };

export default function AdminUsersPage() {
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
        await api.delete(`/admin/users/${action.user.id}`);
        toast.success('User deleted');
      } else {
        await api.put(`/admin/users/${action.user.id}/status`, { status: action.type });
        toast.success(action.type === 'ACTIVE' ? 'User activated' : 'User suspended');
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
        title="Users"
        description="All customer and admin accounts on the platform."
        endpoint="/admin/users"
        keyOf={(row) => String(row.id)}
        columns={[
          { key: 'name', label: 'Name', render: (row) => <span className="font-medium">{row.name}</span> },
          { key: 'email', label: 'Email' },
          { key: 'role', label: 'Role', render: (row) => <Badge tone={row.role === 'SUPER_ADMIN' ? 'brand' : 'slate'}>{row.role}</Badge> },
          { key: 'status', label: 'Status', render: (row) => <Badge tone={toneForStatus(String(row.status))}>{row.status}</Badge> },
          { key: 'chatbots', label: 'Chatbots', render: (row) => String(row._count?.chatbots ?? 0) },
          { key: 'subscriptions', label: 'Subscriptions', render: (row) => String(row._count?.subscriptions ?? 0) },
          { key: 'createdAt', label: 'Joined', render: (row) => formatDate(row.createdAt) },
        ]}
        actions={(row, refresh) => (
          <>
            {row.status === 'SUSPENDED' ? (
              <Button size="sm" variant="ghost" onClick={() => choose({ type: 'ACTIVE', user: row }, refresh)}>Activate</Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => choose({ type: 'SUSPENDED', user: row }, refresh)}>Suspend</Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => choose({ type: 'delete', user: row }, refresh)}>Delete</Button>
          </>
        )}
      />
      <ConfirmDialog
        open={action !== null}
        title={action?.type === 'delete' ? 'Delete user?' : action?.type === 'ACTIVE' ? 'Activate user?' : 'Suspend user?'}
        description={action && action.type === 'delete'
          ? `${action.user.name} will be deactivated and hidden from the user list.`
          : action
            ? `This will update the status of ${action.user.name}.`
            : ''}
        confirmLabel="Apply"
        destructive={action?.type === 'delete'}
        loading={busy}
        onConfirm={() => void run()}
        onClose={() => setAction(null)}
      />
    </>
  );
}
