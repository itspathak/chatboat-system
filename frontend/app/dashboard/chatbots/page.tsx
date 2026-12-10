'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Bot, ExternalLink, PauseCircle, PlayCircle, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge, toneForStatus } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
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
import { formatDate } from '@/lib/format';
import type { Business, Chatbot, Product } from '@/types';

type BotAction = { type: 'delete' | 'suspend' | 'activate'; bot: Chatbot };

export default function ChatbotsPage() {
  const chatbots = useApi<Chatbot[]>('/chatbots');
  const businesses = useApi<Business[]>('/businesses');
  const products = useApi<Product[]>('/products');
  const toast = useToast();

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', welcomeMessage: '', businessId: '', productId: '', domain: '' });
  const [action, setAction] = useState<BotAction | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const refreshAll = () => {
    void chatbots.refetch();
    void businesses.refetch();
    void products.refetch();
  };

  const openCreate = () => {
    setForm({
      name: '',
      welcomeMessage: '',
      businessId: businesses.data?.[0]?.id ?? '',
      productId: products.data?.[0]?.id ?? '',
      domain: '',
    });
    setCreateError(null);
    setCreateOpen(true);
  };

  const submit = async () => {
    setCreating(true);
    setCreateError(null);
    try {
      await api.post<Chatbot>('/chatbots', {
        businessId: form.businessId,
        productId: form.productId,
        name: form.name,
        ...(form.welcomeMessage.trim() ? { welcomeMessage: form.welcomeMessage.trim() } : {}),
        ...(form.domain.trim() ? { domain: form.domain.trim() } : {}),
      });
      toast.success('Chatbot created');
      setCreateOpen(false);
      void chatbots.refetch();
    } catch (caught) {
      setCreateError(errorMessage(caught));
    } finally {
      setCreating(false);
    }
  };

  const submitCreate = (event: FormEvent) => {
    event.preventDefault();
    void submit();
  };

  const runAction = async () => {
    if (!action) return;
    setActionBusy(true);
    try {
      if (action.type === 'delete') {
        await api.delete(`/chatbots/${action.bot.id}`);
        toast.success('Chatbot deleted');
      } else {
        await api.put(`/chatbots/${action.bot.id}`, { status: action.type === 'suspend' ? 'SUSPENDED' : 'ACTIVE' });
        toast.success(action.type === 'suspend' ? 'Chatbot suspended' : 'Chatbot activated');
      }
      setAction(null);
      void chatbots.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setActionBusy(false);
    }
  };

  const columns: Array<Column<Chatbot>> = [
    {
      key: 'name',
      label: 'Chatbot',
      render: (bot) => (
        <div>
          <Link href={`/dashboard/chatbots/${bot.id}`} className="font-medium text-slate-900 hover:text-brand-600 dark:text-white dark:hover:text-brand-300">
            {bot.name}
          </Link>
          <p className="font-mono text-xs text-slate-400">{bot.id}</p>
        </div>
      ),
    },
    { key: 'business', label: 'Business', render: (bot) => bot.business?.name ?? '—' },
    { key: 'product', label: 'Product', render: (bot) => bot.product?.name ?? '—' },
    { key: 'status', label: 'Status', render: (bot) => <Badge tone={toneForStatus(bot.status)}>{bot.status}</Badge> },
    { key: 'conversations', label: 'Conversations', render: (bot) => String(bot._count?.conversations ?? 0) },
    { key: 'createdAt', label: 'Created', render: (bot) => formatDate(bot.createdAt) },
    {
      key: 'actions',
      label: 'Actions',
      render: (bot) => (
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/dashboard/chatbots/${bot.id}`} className={buttonClasses('outline', 'sm')}>
            <ExternalLink className="h-4 w-4" /> Open
          </Link>
          {bot.status === 'ACTIVE' ? (
            <Button variant="ghost" size="sm" onClick={() => setAction({ type: 'suspend', bot })} icon={<PauseCircle className="h-4 w-4" />}>Suspend</Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setAction({ type: 'activate', bot })} icon={<PlayCircle className="h-4 w-4" />}>Activate</Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => setAction({ type: 'delete', bot })} icon={<Trash2 className="h-4 w-4" />}>Delete</Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Chatbots"
        description="Create, configure and control every assistant you own."
        actions={<>
          <Button variant="outline" size="sm" onClick={refreshAll} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>
          <Button size="sm" onClick={openCreate} icon={<Plus className="h-4 w-4" />}>New chatbot</Button>
        </>}
      />

      {chatbots.error ? <Alert tone="error" title="Could not load chatbots">{chatbots.error}</Alert> : null}
      {businesses.error ? <Alert tone="error" title="Could not load businesses">{businesses.error}</Alert> : null}
      {products.error ? <Alert tone="error" title="Could not load products">{products.error}</Alert> : null}

      <Card className="overflow-hidden">
        {chatbots.loading ? <div className="p-8"><Spinner label="Loading chatbots…" /></div> : (
          <DataTable
            columns={columns}
            rows={chatbots.data ?? []}
            keyOf={(bot) => bot.id}
            empty="No chatbots yet. Create one to get started."
          />
        )}
      </Card>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create a chatbot"
        description="Choose a business and product, then name your assistant."
        footer={<>
          <Button variant="ghost" size="sm" onClick={() => setCreateOpen(false)} disabled={creating}>Cancel</Button>
          <Button size="sm" onClick={() => void submit()} loading={creating}>Create chatbot</Button>
        </>}
      >
        <form onSubmit={submitCreate} className="space-y-4" id="create-chatbot-form">
          {createError ? <Alert tone="error">{createError}</Alert> : null}
          {businesses.data?.length === 0 ? (
            <Alert tone="info" title="Create a business first">
              Chatbots belong to a business. <Link href="/dashboard/settings" onClick={() => setCreateOpen(false)} className="font-medium underline">Add one in account settings</Link>.
            </Alert>
          ) : null}
          <Input label="Chatbot name" required minLength={2} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Support assistant" />
          <Textarea label="Welcome message" rows={3} value={form.welcomeMessage} onChange={(event) => setForm({ ...form, welcomeMessage: event.target.value })} placeholder="Hello! How can I help you today?" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Business" required value={form.businessId} onChange={(event) => setForm({ ...form, businessId: event.target.value })}>
              <option value="">Select a business</option>
              {(businesses.data ?? []).map((business) => <option key={business.id} value={business.id}>{business.name}</option>)}
            </Select>
            <Select label="Product" required value={form.productId} onChange={(event) => setForm({ ...form, productId: event.target.value })}>
              <option value="">Select a product</option>
              {(products.data ?? []).map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
            </Select>
          </div>
          <Input label="Initial domain" value={form.domain} onChange={(event) => setForm({ ...form, domain: event.target.value })} placeholder="example.com" hint="Optional. You can verify domains later in the installation tab." />
        </form>
      </Modal>

      <ConfirmDialog
        open={action !== null}
        title={action?.type === 'delete' ? 'Delete chatbot?' : action?.type === 'suspend' ? 'Suspend chatbot?' : 'Activate chatbot?'}
        description={action && action.type === 'delete'
          ? `${action.bot.name} will be removed from your dashboard and its widget will stop working.`
          : action && action.type === 'suspend'
            ? `${action.bot.name} will stop answering until you activate it again.`
            : action
              ? `${action.bot.name} will start answering again. An active subscription is required.`
              : ''}
        confirmLabel={action?.type === 'delete' ? 'Delete' : action?.type === 'suspend' ? 'Suspend' : 'Activate'}
        destructive={action?.type === 'delete'}
        loading={actionBusy}
        onConfirm={() => void runAction()}
        onClose={() => setAction(null)}
      />
    </>
  );
}
