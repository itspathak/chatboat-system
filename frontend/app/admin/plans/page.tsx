'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable, type Column } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/dashboard/confirm-dialog';
import { useApi } from '@/hooks/use-api';
import { api, errorMessage } from '@/lib/api';
import { formatCurrency, formatNumber } from '@/lib/format';
import type { AdminRow } from '@/types';

const defaults: Record<string, string> = {
  productId: '', name: '', code: '', billingCycle: 'MONTHLY', price: '', currency: 'INR',
  messageLimit: '', tokenLimit: '', documentLimit: '', websitePageLimit: '', maxChatbots: '1',
  razorpayPlanId: '', trialDays: '0', sortOrder: '0', isActive: 'true',
};

const numericKeys = new Set(['price', 'messageLimit', 'tokenLimit', 'documentLimit', 'websitePageLimit', 'maxChatbots', 'trialDays', 'sortOrder']);

export default function AdminPlansPage() {
  const toast = useToast();
  const plans = useApi<AdminRow[]>('/admin/plans');
  const products = useApi<AdminRow[]>('/admin/products');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminRow | null>(null);
  const [form, setForm] = useState<Record<string, string>>(defaults);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...defaults, productId: products.data?.[0]?.id ? String(products.data[0].id) : '' });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (row: AdminRow) => {
    setEditing(row);
    setForm({
      ...defaults,
      ...Object.fromEntries(Object.keys(defaults).map((key) => [key, String(row[key] ?? '')])),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const save = async () => {
    setBusy(true);
    setFormError(null);
    try {
      const payload: Record<string, unknown> = {};
      Object.keys(defaults).forEach((key) => {
        const raw = form[key] ?? '';
        if (numericKeys.has(key)) payload[key] = Number(raw);
        else if (key === 'isActive') payload[key] = raw === 'true';
        else if (key === 'razorpayPlanId') payload[key] = raw.trim() ? raw.trim() : null;
        else payload[key] = raw;
      });
      if (editing) {
        await api.put(`/admin/plans/${editing.id}`, payload);
        toast.success('Plan updated');
      } else {
        await api.post('/admin/plans', payload);
        toast.success('Plan created');
      }
      setModalOpen(false);
      void plans.refetch();
    } catch (caught) {
      setFormError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/admin/plans/${deleteTarget.id}`);
      toast.success('Plan deleted');
      setDeleteTarget(null);
      void plans.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setDeleting(false);
    }
  };

  const columns: Array<Column<AdminRow>> = [
    { key: 'name', label: 'Name', render: (row) => <span className="font-medium">{row.name}</span> },
    { key: 'code', label: 'Code', render: (row) => <Badge>{row.code}</Badge> },
    { key: 'product', label: 'Product', render: (row) => row.product?.name ?? '—' },
    { key: 'cycle', label: 'Cycle', render: (row) => String(row.billingCycle) },
    { key: 'price', label: 'Price', render: (row) => formatCurrency(row.price, row.currency) },
    { key: 'messages', label: 'Messages', render: (row) => formatNumber(row.messageLimit) },
    { key: 'razorpay', label: 'Razorpay plan', render: (row) => row.razorpayPlanId ?? '—' },
    { key: 'isActive', label: 'Active', render: (row) => <Badge tone={row.isActive ? 'green' : 'red'}>{row.isActive ? 'Yes' : 'No'}</Badge> },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => openEdit(row)} icon={<Pencil className="h-4 w-4" />}>Edit</Button>
          <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(row)} icon={<Trash2 className="h-4 w-4" />}>Delete</Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Plans</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Billing plans used for checkout and entitlements.</p>
        </div>
        <Button size="sm" onClick={openCreate} icon={<Plus className="h-4 w-4" />}>New plan</Button>
      </div>

      {plans.error ? <Alert tone="error" title="Could not load plans">{plans.error}</Alert> : null}
      {products.error ? <Alert tone="error" title="Could not load products">{products.error}</Alert> : null}
      <Card className="overflow-hidden">
        {plans.loading ? <div className="p-8"><Spinner label="Loading plans…" /></div> : (
          <DataTable columns={columns} rows={plans.data ?? []} keyOf={(row) => String(row.id)} empty="No plans found." />
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit plan' : 'Create plan'}
        description="Plan limits are enforced by the API."
        size="lg"
        footer={<>
          <Button variant="ghost" size="sm" onClick={() => setModalOpen(false)} disabled={busy}>Cancel</Button>
          <Button size="sm" onClick={() => void save()} loading={busy}>{editing ? 'Save changes' : 'Create plan'}</Button>
        </>}
      >
        <div className="space-y-4">
          {formError ? <Alert tone="error">{formError}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Select label="Product" required value={form.productId ?? ''} onChange={(event) => setForm({ ...form, productId: event.target.value })}>
                <option value="">Select a product</option>
                {(products.data ?? []).map((product) => <option key={String(product.id)} value={String(product.id)}>{product.name}</option>)}
              </Select>
            </div>
            <Input label="Plan name" value={form.name ?? ''} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            <Input label="Code" value={form.code ?? ''} onChange={(event) => setForm({ ...form, code: event.target.value })} hint="Lowercase letters, numbers, underscores or hyphens." />
            <Select label="Billing cycle" value={form.billingCycle ?? ''} onChange={(event) => setForm({ ...form, billingCycle: event.target.value })}>
              <option value="MONTHLY">Monthly</option>
              <option value="YEARLY">Yearly</option>
            </Select>
            <Input label="Price" type="number" value={form.price ?? ''} onChange={(event) => setForm({ ...form, price: event.target.value })} />
            <Input label="Currency" value={form.currency ?? ''} onChange={(event) => setForm({ ...form, currency: event.target.value })} />
            <Input label="Message limit" type="number" value={form.messageLimit ?? ''} onChange={(event) => setForm({ ...form, messageLimit: event.target.value })} />
            <Input label="Token limit" type="number" value={form.tokenLimit ?? ''} onChange={(event) => setForm({ ...form, tokenLimit: event.target.value })} />
            <Input label="Document limit" type="number" value={form.documentLimit ?? ''} onChange={(event) => setForm({ ...form, documentLimit: event.target.value })} />
            <Input label="Website page limit" type="number" value={form.websitePageLimit ?? ''} onChange={(event) => setForm({ ...form, websitePageLimit: event.target.value })} />
            <Input label="Max chatbots" type="number" value={form.maxChatbots ?? ''} onChange={(event) => setForm({ ...form, maxChatbots: event.target.value })} />
            <Input label="Razorpay plan ID" value={form.razorpayPlanId ?? ''} onChange={(event) => setForm({ ...form, razorpayPlanId: event.target.value })} />
            <Input label="Trial days" type="number" value={form.trialDays ?? ''} onChange={(event) => setForm({ ...form, trialDays: event.target.value })} />
            <Input label="Sort order" type="number" value={form.sortOrder ?? ''} onChange={(event) => setForm({ ...form, sortOrder: event.target.value })} />
            <Select label="Active" value={form.isActive ?? ''} onChange={(event) => setForm({ ...form, isActive: event.target.value })}>
              <option value="true">Yes</option>
              <option value="false">No</option>
            </Select>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete plan?"
        description={`${deleteTarget?.name ?? 'This plan'} will be hidden from pricing and checkout.`}
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => void remove()}
        onClose={() => setDeleteTarget(null)}
      />
    </>
  );
}
