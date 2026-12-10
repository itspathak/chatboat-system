'use client';

import { useEffect, useState } from 'react';
import { Building2, Plus, Save } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { useApi } from '@/hooks/use-api';
import { api, errorMessage } from '@/lib/api';
import { parseJson } from '@/lib/utils';
import type { Business, Chatbot } from '@/types';

export function BusinessPanel({ chatbot, onSaved }: { chatbot: Chatbot; onSaved: () => void }) {
  const toast = useToast();
  const businesses = useApi<Business[]>('/businesses');
  const [selectedId, setSelectedId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [newBusiness, setNewBusiness] = useState({ name: '', category: '' });
  const [form, setForm] = useState({
    name: '',
    category: '',
    description: '',
    websiteUrl: '',
    address: '',
    phone: '',
    email: '',
    services: '',
    additionalInstructions: '',
    openingHours: '',
  });

  useEffect(() => {
    if (!businesses.data || businesses.data.length === 0) return;
    const preferred = chatbot.business?.id && businesses.data.some((item) => item.id === chatbot.business?.id)
      ? chatbot.business.id
      : businesses.data[0].id;
    setSelectedId((current) => current || preferred);
  }, [businesses.data, chatbot.business?.id]);

  const selected = businesses.data?.find((business) => business.id === selectedId) ?? null;

  useEffect(() => {
    if (!selected) return;
    setForm({
      name: selected.name,
      category: selected.category,
      description: selected.description ?? '',
      websiteUrl: selected.websiteUrl ?? '',
      address: selected.address ?? '',
      phone: selected.phone ?? '',
      email: selected.email ?? '',
      services: (selected.services ?? []).join('\n'),
      additionalInstructions: selected.additionalInstructions ?? '',
      openingHours: selected.openingHours ? JSON.stringify(selected.openingHours, null, 2) : '',
    });
  }, [selected]);

  const save = async () => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      await api.put(`/businesses/${selected.id}`, {
        name: form.name,
        category: form.category,
        description: form.description,
        websiteUrl: form.websiteUrl,
        address: form.address,
        phone: form.phone,
        email: form.email,
        services: form.services.split('\n').map((item) => item.trim()).filter(Boolean),
        additionalInstructions: form.additionalInstructions,
        openingHours: form.openingHours.trim() ? parseJson<Record<string, string>>(form.openingHours, {}) : null,
      });
      toast.success('Business settings saved');
      void businesses.refetch();
      onSaved();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const createBusiness = async () => {
    setCreating(true);
    setCreateError(null);
    try {
      const created = await api.post<Business>('/businesses', { name: newBusiness.name, category: newBusiness.category });
      toast.success('Business created');
      setCreateOpen(false);
      setNewBusiness({ name: '', category: '' });
      await businesses.refetch();
      setSelectedId(created.id);
    } catch (caught) {
      setCreateError(errorMessage(caught));
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Business settings</CardTitle>
          <CardDescription>This information grounds the assistant&apos;s answers about your company.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {businesses.error ? <Alert tone="error" title="Could not load businesses">{businesses.error}</Alert> : null}
          {error ? <Alert tone="error">{error}</Alert> : null}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="w-full max-w-sm">
              <Select label="Business" value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
                <option value="">Select a business</option>
                {(businesses.data ?? []).map((business) => <option key={business.id} value={business.id}>{business.name}</option>)}
              </Select>
            </div>
            <Button variant="outline" onClick={() => setCreateOpen(true)} icon={<Plus className="h-4 w-4" />}>New business</Button>
          </div>

          {!selected ? (
            <div className="rounded-xl border border-dashed border-slate-300 px-5 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              {businesses.loading ? 'Loading businesses…' : 'Select or create a business to edit its settings.'}
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Name" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
                <Input label="Category" required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} />
                <Input label="Website" value={form.websiteUrl} onChange={(event) => setForm({ ...form, websiteUrl: event.target.value })} placeholder="https://…" />
                <Input label="Phone" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
                <Input label="Email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
                <Input label="Address" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
              </div>
              <Textarea label="Description" rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
              <Textarea label="Services" rows={3} value={form.services} onChange={(event) => setForm({ ...form, services: event.target.value })} hint="One service per line." />
              <Textarea label="Additional instructions" rows={4} value={form.additionalInstructions} onChange={(event) => setForm({ ...form, additionalInstructions: event.target.value })} />
              <Textarea label="Opening hours (JSON)" rows={3} value={form.openingHours} onChange={(event) => setForm({ ...form, openingHours: event.target.value })} hint='Example: {"mon":"09:00-18:00"}' />
              <Button onClick={() => void save()} loading={busy} icon={<Save className="h-4 w-4" />}>Save business settings</Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create a business"
        description="Businesses keep customers, chatbots and knowledge separate."
        size="sm"
        footer={<>
          <Button variant="ghost" size="sm" onClick={() => setCreateOpen(false)} disabled={creating}>Cancel</Button>
          <Button size="sm" onClick={() => void createBusiness()} loading={creating}>Create business</Button>
        </>}
      >
        <div className="space-y-4">
          {createError ? <Alert tone="error">{createError}</Alert> : null}
          <Input label="Business name" required minLength={2} value={newBusiness.name} onChange={(event) => setNewBusiness({ ...newBusiness, name: event.target.value })} />
          <Input label="Category" required value={newBusiness.category} onChange={(event) => setNewBusiness({ ...newBusiness, category: event.target.value })} />
        </div>
      </Modal>
    </>
  );
}
