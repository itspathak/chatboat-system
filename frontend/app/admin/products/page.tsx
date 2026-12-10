'use client';

import { useRef, useState } from 'react';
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
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/dashboard/confirm-dialog';
import { useApi } from '@/hooks/use-api';
import { api, errorMessage } from '@/lib/api';
import { formatCurrency, formatNumber } from '@/lib/format';
import { parseJson } from '@/lib/utils';
import type { AdminRow } from '@/types';

type Field = { key: string; label: string; type: 'text' | 'number' | 'textarea' | 'select'; options?: Array<{ value: string; label: string }>; hint?: string };

const fields: Field[] = [
  { key: 'name', label: 'Name', type: 'text' },
  { key: 'slug', label: 'Slug', type: 'text', hint: 'Lowercase letters, numbers and hyphens.' },
  { key: 'description', label: 'Description', type: 'textarea' },
  { key: 'systemPrompt', label: 'System prompt', type: 'textarea' },
  { key: 'monthlyPrice', label: 'Monthly price', type: 'number' },
  { key: 'yearlyPrice', label: 'Yearly price', type: 'number' },
  { key: 'currency', label: 'Currency', type: 'text' },
  { key: 'messageLimit', label: 'Message limit', type: 'number' },
  { key: 'tokenLimit', label: 'Token limit', type: 'number' },
  { key: 'documentLimit', label: 'Document limit', type: 'number' },
  { key: 'websitePageLimit', label: 'Website page limit', type: 'number' },
  { key: 'maxChatbots', label: 'Max chatbots', type: 'number' },
  { key: 'defaultModel', label: 'Default model', type: 'text' },
  { key: 'defaultEmbeddingModel', label: 'Embedding model', type: 'text' },
  { key: 'features', label: 'Features', type: 'textarea', hint: 'One feature per line.' },
  { key: 'appearance', label: 'Appearance JSON', type: 'textarea', hint: 'JSON object. Use {} for defaults.' },
  { key: 'sortOrder', label: 'Sort order', type: 'number' },
  { key: 'isActive', label: 'Active', type: 'select', options: [{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }] },
];

const defaults: Record<string, string> = {
  name: '', slug: '', description: '', systemPrompt: '', monthlyPrice: '', yearlyPrice: '', currency: 'INR',
  messageLimit: '', tokenLimit: '', documentLimit: '', websitePageLimit: '', maxChatbots: '1',
  defaultModel: 'gpt-4o-mini', defaultEmbeddingModel: 'text-embedding-3-small', features: '', appearance: '{}',
  sortOrder: '0', isActive: 'true',
};

const numericKeys = new Set(['monthlyPrice', 'yearlyPrice', 'messageLimit', 'tokenLimit', 'documentLimit', 'websitePageLimit', 'maxChatbots', 'sortOrder']);

export default function AdminProductsPage() {
  const toast = useToast();
  const products = useApi<AdminRow[]>('/admin/products');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminRow | null>(null);
  const [form, setForm] = useState<Record<string, string>>(defaults);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const refreshRef = useRef<() => void>(() => undefined);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...defaults });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (row: AdminRow, refresh: () => void) => {
    refreshRef.current = refresh;
    setEditing(row);
    setForm({
      ...defaults,
      ...Object.fromEntries(fields.map((field) => [field.key, field.key === 'features'
        ? (Array.isArray(row.features) ? row.features.join('\n') : '')
        : field.key === 'appearance'
          ? JSON.stringify(row.appearance ?? {}, null, 2)
          : String(row[field.key] ?? '')])),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const save = async () => {
    setBusy(true);
    setFormError(null);
    try {
      const payload: Record<string, unknown> = {};
      fields.forEach((field) => {
        const raw = form[field.key] ?? '';
        if (numericKeys.has(field.key)) payload[field.key] = Number(raw);
        else if (field.key === 'features') payload[field.key] = raw.split('\n').map((item) => item.trim()).filter(Boolean);
        else if (field.key === 'appearance') payload[field.key] = parseJson<Record<string, unknown>>(raw, {});
        else if (field.key === 'isActive') payload[field.key] = raw === 'true';
        else payload[field.key] = raw;
      });
      if (editing) {
        await api.put(`/admin/products/${editing.id}`, payload);
        toast.success('Product updated');
      } else {
        await api.post('/admin/products', payload);
        toast.success('Product created');
      }
      setModalOpen(false);
      void products.refetch();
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
      await api.delete(`/admin/products/${deleteTarget.id}`);
      toast.success('Product deleted');
      setDeleteTarget(null);
      void products.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setDeleting(false);
    }
  };

  const columns: Array<Column<AdminRow>> = [
    { key: 'name', label: 'Name', render: (row) => <span className="font-medium">{row.name}</span> },
    { key: 'slug', label: 'Slug', render: (row) => <Badge>{row.slug}</Badge> },
    { key: 'monthlyPrice', label: 'Monthly', render: (row) => formatCurrency(row.monthlyPrice, row.currency) },
    { key: 'yearlyPrice', label: 'Yearly', render: (row) => formatCurrency(row.yearlyPrice, row.currency) },
    { key: 'messages', label: 'Messages', render: (row) => formatNumber(row.messageLimit) },
    { key: 'isActive', label: 'Active', render: (row) => <Badge tone={row.isActive ? 'green' : 'red'}>{row.isActive ? 'Yes' : 'No'}</Badge> },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => openEdit(row, () => void products.refetch())} icon={<Pencil className="h-4 w-4" />}>Edit</Button>
          <Button size="sm" variant="ghost" onClick={() => { refreshRef.current = () => void products.refetch(); setDeleteTarget(row); }} icon={<Trash2 className="h-4 w-4" />}>Delete</Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Products</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Catalog entries with pricing, limits and defaults.</p>
        </div>
        <Button size="sm" onClick={openCreate} icon={<Plus className="h-4 w-4" />}>New product</Button>
      </div>

      {products.error ? <Alert tone="error" title="Could not load products">{products.error}</Alert> : null}
      <Card className="overflow-hidden">
        {products.loading ? <div className="p-8"><Spinner label="Loading products…" /></div> : (
          <DataTable columns={columns} rows={products.data ?? []} keyOf={(row) => String(row.id)} empty="No products found." />
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit product' : 'Create product'}
        description="Products define defaults and limits for chatbots."
        size="xl"
        footer={<>
          <Button variant="ghost" size="sm" onClick={() => setModalOpen(false)} disabled={busy}>Cancel</Button>
          <Button size="sm" onClick={() => void save()} loading={busy}>{editing ? 'Save changes' : 'Create product'}</Button>
        </>}
      >
        <div className="space-y-4">
          {formError ? <Alert tone="error">{formError}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((field) => field.type === 'textarea' ? (
              <div key={field.key} className="sm:col-span-2">
                <Textarea label={field.label} rows={field.key === 'systemPrompt' ? 5 : 3} value={form[field.key] ?? ''} onChange={(event) => setForm({ ...form, [field.key]: event.target.value })} hint={field.hint} />
              </div>
            ) : field.type === 'select' ? (
              <Select key={field.key} label={field.label} value={form[field.key] ?? ''} onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}>
                {(field.options ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </Select>
            ) : (
              <Input key={field.key} label={field.label} type={field.type === 'number' ? 'number' : 'text'} value={form[field.key] ?? ''} onChange={(event) => setForm({ ...form, [field.key]: event.target.value })} hint={field.hint} />
            ))}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete product?"
        description={`${deleteTarget?.name ?? 'This product'} will be hidden from the marketplace.`}
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => void remove()}
        onClose={() => setDeleteTarget(null)}
      />
    </>
  );
}
