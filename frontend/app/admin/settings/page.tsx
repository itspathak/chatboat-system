'use client';

import { useState } from 'react';
import { Pencil, Plus, Settings2, Sparkles } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable, type Column } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Tabs } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { useApi } from '@/hooks/use-api';
import { api, errorMessage } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/format';
import type { AdminRow } from '@/types';

type TabId = 'settings' | 'providers';

interface SettingForm {
  key: string;
  value: string;
  description: string;
}

interface ProviderForm {
  name: string;
  provider: string;
  chatModel: string;
  embeddingModel: string;
  inputCost: string;
  outputCost: string;
  isActive: 'true' | 'false';
}

const emptySetting: SettingForm = { key: '', value: '', description: '' };
const emptyProvider: ProviderForm = {
  name: '',
  provider: 'openai',
  chatModel: 'gpt-4o-mini',
  embeddingModel: 'text-embedding-3-small',
  inputCost: '0',
  outputCost: '0',
  isActive: 'true',
};

function stringifyValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function parseValue(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return raw;
  }
}

function previewValue(value: unknown): string {
  const text = stringifyValue(value).replace(/\s+/g, ' ').trim();
  return text.length > 120 ? `${text.slice(0, 117)}…` : text || '—';
}

export default function AdminSettingsPage() {
  const toast = useToast();
  const [tab, setTab] = useState<TabId>('settings');

  const settings = useApi<AdminRow[]>('/admin/settings');
  const providers = useApi<AdminRow[]>('/admin/ai-providers');

  const [settingForm, setSettingForm] = useState<SettingForm>(emptySetting);
  const [editingSetting, setEditingSetting] = useState<AdminRow | null>(null);
  const [settingOpen, setSettingOpen] = useState(false);
  const [settingBusy, setSettingBusy] = useState(false);
  const [settingError, setSettingError] = useState<string | null>(null);

  const [providerForm, setProviderForm] = useState<ProviderForm>(emptyProvider);
  const [editingProvider, setEditingProvider] = useState<AdminRow | null>(null);
  const [providerOpen, setProviderOpen] = useState(false);
  const [providerBusy, setProviderBusy] = useState(false);
  const [providerError, setProviderError] = useState<string | null>(null);

  const openSettingCreate = () => {
    setEditingSetting(null);
    setSettingForm(emptySetting);
    setSettingError(null);
    setSettingOpen(true);
  };

  const openSettingEdit = (row: AdminRow) => {
    setEditingSetting(row);
    setSettingForm({
      key: String(row.key ?? ''),
      value: stringifyValue(row.value),
      description: String(row.description ?? ''),
    });
    setSettingError(null);
    setSettingOpen(true);
  };

  const saveSetting = async () => {
    const key = settingForm.key.trim();
    if (key.length < 2) {
      setSettingError('Key must contain at least 2 characters.');
      return;
    }
    setSettingBusy(true);
    setSettingError(null);
    try {
      await api.put('/admin/settings', {
        key,
        value: parseValue(settingForm.value),
        description: settingForm.description.trim() || undefined,
      });
      toast.success(editingSetting ? 'Setting updated' : 'Setting created');
      setSettingOpen(false);
      void settings.refetch();
    } catch (caught) {
      setSettingError(errorMessage(caught));
    } finally {
      setSettingBusy(false);
    }
  };

  const openProviderCreate = () => {
    setEditingProvider(null);
    setProviderForm(emptyProvider);
    setProviderError(null);
    setProviderOpen(true);
  };

  const openProviderEdit = (row: AdminRow) => {
    setEditingProvider(row);
    setProviderForm({
      name: String(row.name ?? ''),
      provider: String(row.provider ?? 'openai'),
      chatModel: String(row.chatModel ?? ''),
      embeddingModel: String(row.embeddingModel ?? ''),
      inputCost: String(row.costPerMillionInputTokens ?? 0),
      outputCost: String(row.costPerMillionOutputTokens ?? 0),
      isActive: row.isActive === false ? 'false' : 'true',
    });
    setProviderError(null);
    setProviderOpen(true);
  };

  const saveProvider = async () => {
    const name = providerForm.name.trim();
    if (name.length < 2) {
      setProviderError('Name must contain at least 2 characters.');
      return;
    }
    const inputCost = Number(providerForm.inputCost);
    const outputCost = Number(providerForm.outputCost);
    if (!Number.isFinite(inputCost) || inputCost < 0 || !Number.isFinite(outputCost) || outputCost < 0) {
      setProviderError('Token costs must be non-negative numbers.');
      return;
    }
    setProviderBusy(true);
    setProviderError(null);
    try {
      await api.put('/admin/ai-providers', {
        name,
        provider: providerForm.provider.trim() || 'openai',
        chatModel: providerForm.chatModel.trim(),
        embeddingModel: providerForm.embeddingModel.trim(),
        costPerMillionInputTokens: inputCost,
        costPerMillionOutputTokens: outputCost,
        isActive: providerForm.isActive === 'true',
      });
      toast.success(editingProvider ? 'AI provider updated' : 'AI provider created');
      setProviderOpen(false);
      void providers.refetch();
    } catch (caught) {
      setProviderError(errorMessage(caught));
    } finally {
      setProviderBusy(false);
    }
  };

  const settingColumns: Array<Column<AdminRow>> = [
    { key: 'key', label: 'Key', render: (row) => <span className="font-medium">{row.key}</span> },
    { key: 'value', label: 'Value', render: (row) => <span className="max-w-md truncate text-slate-500 dark:text-slate-400">{previewValue(row.value)}</span> },
    { key: 'description', label: 'Description', render: (row) => row.description || '—' },
    { key: 'updatedAt', label: 'Updated', render: (row) => formatDate(row.updatedAt) },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <Button
          size="sm"
          variant="ghost"
          icon={<Pencil className="h-4 w-4" />}
          onClick={() => openSettingEdit(row)}
        >
          Edit
        </Button>
      ),
    },
  ];

  const providerColumns: Array<Column<AdminRow>> = [
    { key: 'name', label: 'Name', render: (row) => <span className="font-medium">{row.name}</span> },
    { key: 'provider', label: 'Vendor', render: (row) => row.provider || '—' },
    { key: 'chatModel', label: 'Chat model', render: (row) => row.chatModel || '—' },
    { key: 'embeddingModel', label: 'Embedding model', render: (row) => row.embeddingModel || '—' },
    {
      key: 'inputCost',
      label: 'Input / 1M',
      render: (row) => formatCurrency(row.costPerMillionInputTokens ?? 0, 'USD'),
    },
    {
      key: 'outputCost',
      label: 'Output / 1M',
      render: (row) => formatCurrency(row.costPerMillionOutputTokens ?? 0, 'USD'),
    },
    {
      key: 'isActive',
      label: 'Active',
      render: (row) => <Badge tone={row.isActive ? 'green' : 'red'}>{row.isActive ? 'Yes' : 'No'}</Badge>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <Button
          size="sm"
          variant="ghost"
          icon={<Pencil className="h-4 w-4" />}
          onClick={() => openProviderEdit(row)}
        >
          Edit
        </Button>
      ),
    },
  ];

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Manage platform-wide configuration and AI usage estimates.</p>
      </div>

      <Tabs
        className="mb-6"
        value={tab}
        onChange={(value) => setTab(value as TabId)}
        items={[
          { id: 'settings', label: 'General', icon: <Settings2 className="h-4 w-4" /> },
          { id: 'providers', label: 'AI providers', icon: <Sparkles className="h-4 w-4" /> },
        ]}
      />

      {tab === 'settings' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={openSettingCreate} icon={<Plus className="h-4 w-4" />}>New setting</Button>
          </div>
          {settings.error ? <Alert tone="error" title="Could not load settings">{settings.error}</Alert> : null}
          <Card className="overflow-hidden">
            {settings.loading ? (
              <div className="p-8"><Spinner label="Loading settings…" /></div>
            ) : (
              <DataTable
                columns={settingColumns}
                rows={settings.data ?? []}
                keyOf={(row) => String(row.key)}
                empty="No settings configured yet."
              />
            )}
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={openProviderCreate} icon={<Plus className="h-4 w-4" />}>New provider</Button>
          </div>
          {providers.error ? <Alert tone="error" title="Could not load AI providers">{providers.error}</Alert> : null}
          <Card className="overflow-hidden">
            {providers.loading ? (
              <div className="p-8"><Spinner label="Loading AI providers…" /></div>
            ) : (
              <DataTable
                columns={providerColumns}
                rows={providers.data ?? []}
                keyOf={(row) => String(row.name)}
                empty="No AI providers configured yet."
              />
            )}
          </Card>
        </div>
      )}

      <Modal
        open={settingOpen}
        onClose={() => setSettingOpen(false)}
        title={editingSetting ? 'Edit setting' : 'New setting'}
        description="Values are stored as JSON. Plain text is saved as a string."
        footer={<>
          <Button variant="ghost" size="sm" onClick={() => setSettingOpen(false)} disabled={settingBusy}>Cancel</Button>
          <Button size="sm" onClick={() => void saveSetting()} loading={settingBusy}>Save setting</Button>
        </>}
      >
        <div className="space-y-4">
          {settingError ? <Alert tone="error">{settingError}</Alert> : null}
          <Input
            label="Key"
            required
            value={settingForm.key}
            disabled={editingSetting !== null}
            onChange={(event) => setSettingForm({ ...settingForm, key: event.target.value })}
            hint={editingSetting ? 'The key is fixed for existing settings.' : 'A unique identifier for this setting.'}
          />
          <Textarea
            label="Value"
            rows={7}
            className="font-mono"
            value={settingForm.value}
            onChange={(event) => setSettingForm({ ...settingForm, value: event.target.value })}
          />
          <Input
            label="Description"
            value={settingForm.description}
            onChange={(event) => setSettingForm({ ...settingForm, description: event.target.value })}
          />
        </div>
      </Modal>

      <Modal
        open={providerOpen}
        onClose={() => setProviderOpen(false)}
        title={editingProvider ? 'Edit AI provider' : 'New AI provider'}
        description="Costs are used by the admin usage estimates."
        size="lg"
        footer={<>
          <Button variant="ghost" size="sm" onClick={() => setProviderOpen(false)} disabled={providerBusy}>Cancel</Button>
          <Button size="sm" onClick={() => void saveProvider()} loading={providerBusy}>Save provider</Button>
        </>}
      >
        <div className="space-y-4">
          {providerError ? <Alert tone="error">{providerError}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Name"
              required
              value={providerForm.name}
              disabled={editingProvider !== null}
              onChange={(event) => setProviderForm({ ...providerForm, name: event.target.value })}
              hint={editingProvider ? 'The name is fixed for existing providers.' : undefined}
            />
            <Input
              label="Vendor"
              value={providerForm.provider}
              onChange={(event) => setProviderForm({ ...providerForm, provider: event.target.value })}
            />
            <Input
              label="Chat model"
              value={providerForm.chatModel}
              onChange={(event) => setProviderForm({ ...providerForm, chatModel: event.target.value })}
            />
            <Input
              label="Embedding model"
              value={providerForm.embeddingModel}
              onChange={(event) => setProviderForm({ ...providerForm, embeddingModel: event.target.value })}
            />
            <Input
              label="Input cost per 1M tokens (USD)"
              type="number"
              min="0"
              step="0.01"
              value={providerForm.inputCost}
              onChange={(event) => setProviderForm({ ...providerForm, inputCost: event.target.value })}
            />
            <Input
              label="Output cost per 1M tokens (USD)"
              type="number"
              min="0"
              step="0.01"
              value={providerForm.outputCost}
              onChange={(event) => setProviderForm({ ...providerForm, outputCost: event.target.value })}
            />
            <Select
              label="Active"
              value={providerForm.isActive}
              onChange={(event) => setProviderForm({ ...providerForm, isActive: event.target.value === 'false' ? 'false' : 'true' })}
            >
              <option value="true">Yes</option>
              <option value="false">No</option>
            </Select>
          </div>
        </div>
      </Modal>
    </>
  );
}
