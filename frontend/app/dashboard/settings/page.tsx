'use client';

import { useEffect, useState } from 'react';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable, type Column } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/dashboard/confirm-dialog';
import { useApi } from '@/hooks/use-api';
import { api, errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { AuthUser, Business } from '@/types';

export default function AccountSettingsPage() {
  const toast = useToast();
  const me = useApi<AuthUser>('/auth/me');
  const businesses = useApi<Business[]>('/businesses');
  const [selectedId, setSelectedId] = useState('');
  const [form, setForm] = useState({ name: '', category: '' });
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Business | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!businesses.data || businesses.data.length === 0) return;
    setSelectedId((current) => current || businesses.data![0].id);
  }, [businesses.data]);

  const selected = businesses.data?.find((business) => business.id === selectedId) ?? null;
  useEffect(() => {
    setForm({ name: selected?.name ?? '', category: selected?.category ?? '' });
  }, [selected]);

  const save = async () => {
    setBusy(true);
    try {
      if (selected) {
        await api.put(`/businesses/${selected.id}`, form);
        toast.success('Business updated');
      } else {
        const created = await api.post<Business>('/businesses', form);
        toast.success('Business created');
        setSelectedId(created.id);
      }
      await businesses.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/businesses/${deleteTarget.id}`);
      toast.success('Business deleted');
      if (selectedId === deleteTarget.id) setSelectedId('');
      setDeleteTarget(null);
      void businesses.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setDeleting(false);
    }
  };

  const columns: Array<Column<Business>> = [
    { key: 'name', label: 'Name', render: (business) => <button type="button" onClick={() => setSelectedId(business.id)} className="font-medium text-brand-600 hover:underline dark:text-brand-300">{business.name}</button> },
    { key: 'category', label: 'Category' },
    { key: 'createdAt', label: 'Created', render: (business) => business.createdAt ? formatDate(business.createdAt) : '—' },
    {
      key: 'actions',
      label: 'Actions',
      render: (business) => (
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => setSelectedId(business.id)}>Edit</Button>
          <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(business)} icon={<Trash2 className="h-4 w-4" />}>Delete</Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Account settings"
        description="Your profile and the businesses that own your chatbots."
        actions={<Button variant="outline" size="sm" onClick={() => { void me.refetch(); void businesses.refetch(); }} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>}
      />

      {me.error ? <Alert tone="error" title="Could not load your profile">{me.error}</Alert> : null}
      {businesses.error ? <Alert tone="error" title="Could not load businesses">{businesses.error}</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>Details from your authentication record.</CardDescription>
          </CardHeader>
          <CardContent>
            {me.loading ? <Spinner label="Loading profile…" /> : null}
            {me.data ? (
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-4"><dt className="text-slate-500 dark:text-slate-400">Name</dt><dd className="font-medium text-slate-800 dark:text-slate-100">{me.data.name}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-slate-500 dark:text-slate-400">Email</dt><dd className="font-medium text-slate-800 dark:text-slate-100">{me.data.email}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-slate-500 dark:text-slate-400">Role</dt><dd><Badge tone="brand">{me.data.role}</Badge></dd></div>
                <div className="flex justify-between gap-4"><dt className="text-slate-500 dark:text-slate-400">Status</dt><dd><Badge>{me.data.status}</Badge></dd></div>
                <div className="flex justify-between gap-4"><dt className="text-slate-500 dark:text-slate-400">Joined</dt><dd className="font-medium text-slate-800 dark:text-slate-100">{formatDate(me.data.createdAt)}</dd></div>
              </dl>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{selected ? 'Edit business' : 'New business'}</CardTitle>
            <CardDescription>A business groups chatbots and their knowledge.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input label="Business name" required minLength={2} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            <Input label="Category" required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} />
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void save()} loading={busy}>{selected ? 'Save business' : 'Create business'}</Button>
              {selected ? <Button variant="ghost" onClick={() => { setSelectedId(''); setForm({ name: '', category: '' }); }} icon={<Plus className="h-4 w-4" />}>New</Button> : null}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6 overflow-hidden">
        <CardHeader><CardTitle>Businesses</CardTitle></CardHeader>
        <CardContent>
          {businesses.loading ? <Spinner label="Loading businesses…" /> : (
            <DataTable columns={columns} rows={businesses.data ?? []} keyOf={(business) => business.id} empty="No businesses created yet." />
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete business?"
        description={`${deleteTarget?.name ?? 'This business'} will be removed from your account.`}
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => void remove()}
        onClose={() => setDeleteTarget(null)}
      />
    </>
  );
}
