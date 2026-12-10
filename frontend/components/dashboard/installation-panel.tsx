'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Globe2, Plus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge, toneForStatus } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/dashboard/confirm-dialog';
import { useApi } from '@/hooks/use-api';
import { api, errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { Chatbot, WebsiteDomain } from '@/types';

function normalizeDomain(value: string): string {
  let normalized = value.trim().toLowerCase();
  if (!normalized) return '';
  try {
    if (normalized.includes('://')) normalized = new URL(normalized).hostname;
    else if (/[/:]/.test(normalized)) normalized = new URL(`http://${normalized}`).hostname;
  } catch {
    // Validation on the backend will return a clear error.
  }
  return normalized.replace(/^\[/, '').replace(/\]$/, '').replace(/\.$/, '').replace(/^www\./, '');
}

export function InstallationPanel({ chatbot }: { chatbot: Chatbot }) {
  const toast = useToast();
  const domains = useApi<WebsiteDomain[]>(`/chatbots/${chatbot.id}/domains`);
  const [newDomain, setNewDomain] = useState('');
  const [adding, setAdding] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [manualToken, setManualToken] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<WebsiteDomain | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [widgetUrl, setWidgetUrl] = useState('');

  useEffect(() => {
    const configured = process.env.NEXT_PUBLIC_WIDGET_URL?.trim();
    const apiBase = process.env.NEXT_PUBLIC_API_URL?.trim();
    const derived = apiBase
      ? `${apiBase.replace(/\/api\/v1\/?$/, '')}/widget.js`
      : 'http://localhost:4000/widget.js';
    setWidgetUrl(configured || derived);
  }, []);

  const apiBase = process.env.NEXT_PUBLIC_API_URL?.trim() || 'http://localhost:4000/api/v1';
  // Stable across server/client renders; bump this when a new widget.js is deployed.
  const embedVersion = process.env.NEXT_PUBLIC_WIDGET_VERSION?.trim() || '7';
  const separator = widgetUrl.includes('?') ? '&' : '?';
  const embedCode = `<script src="${widgetUrl}${separator}v=${embedVersion}" data-bot-id="${chatbot.id}" data-api-base="${apiBase}" defer></script>`;

  const addDomain = async () => {
    const domain = normalizeDomain(newDomain);
    if (!domain) {
      toast.error('Enter a domain like example.com or localhost:3000');
      return;
    }
    setAdding(true);
    try {
      await api.post(`/chatbots/${chatbot.id}/domains`, { domain });
      toast.success(
        domain === 'localhost' || domain === '127.0.0.1'
          ? `Added ${domain}. Verify it before going live.`
          : `Added ${domain}. Website training started in the background.`,
      );
      setNewDomain('');
      void domains.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setAdding(false);
    }
  };

  const verifyDomain = async (domain: WebsiteDomain) => {
    setVerifyingId(domain.id);
    try {
      await api.post(`/chatbots/${chatbot.id}/domains/${domain.id}/verify`, manualToken ? { token: manualToken } : {});
      toast.success(`${domain.domain} is verified`);
      setManualToken('');
      void domains.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setVerifyingId(null);
    }
  };

  const deleteDomain = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/chatbots/${chatbot.id}/domains/${deleteTarget.id}`);
      toast.success('Domain removed');
      setDeleteTarget(null);
      void domains.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setDeleting(false);
    }
  };

  const copyEmbed = async () => {
    try {
      await navigator.clipboard.writeText(embedCode);
      toast.success('Embed code copied');
    } catch {
      toast.error('Clipboard access was blocked. Select and copy the code manually.');
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Allowed domains</CardTitle>
          <CardDescription>Published widgets require a verified domain.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {domains.error ? <Alert tone="error" title="Could not load domains">{domains.error}</Alert> : null}
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <Input label="Domain" value={newDomain} onChange={(event) => setNewDomain(event.target.value)} placeholder="example.com or localhost:3000" hint="Paste a URL or host:port too. Real domains are crawled for knowledge; use * to allow any domain." />
            </div>
            <div className="flex items-end">
              <Button onClick={() => void addDomain()} loading={adding} disabled={!newDomain.trim()} icon={<Plus className="h-4 w-4" />}>Add domain</Button>
            </div>
          </div>

          {domains.loading ? <Spinner label="Loading domains…" /> : null}
          {domains.data?.length === 0 ? <p className="text-sm text-slate-500 dark:text-slate-400">No domains configured yet. Without domains, the widget is not restricted.</p> : null}
          <div className="space-y-3">
            {(domains.data ?? []).map((domain) => (
              <div key={domain.id} className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Globe2 className="h-4 w-4 text-slate-400" />
                    <span className="font-medium text-slate-800 dark:text-slate-100">{domain.domain}</span>
                    <Badge tone={domain.verified ? 'green' : 'amber'}>{domain.verified ? 'verified' : 'unverified'}</Badge>
                  </div>
                  <div className="flex gap-2">
                    {!domain.verified ? (
                      <Button size="sm" variant="outline" onClick={() => void verifyDomain(domain)} loading={verifyingId === domain.id} icon={<ShieldCheck className="h-4 w-4" />}>Verify</Button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-4 w-4" />Verified {domain.verifiedAt ? formatDate(domain.verifiedAt) : ''}</span>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(domain)} icon={<Trash2 className="h-4 w-4" />}>Remove</Button>
                  </div>
                </div>
                {!domain.verified ? (
                  <div className="mt-3 rounded-md bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                    <p>Real domain TXT record:</p>
                    <p className="mt-1 font-mono">_chatbot-saas.{domain.domain} → chatbot-saas={domain.verificationToken ?? '—'}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setManualToken(domain.verificationToken ?? '')}
                        icon={<Copy className="h-3.5 w-3.5" />}
                      >
                        Use this token
                      </Button>
                      <span className="text-slate-500 dark:text-slate-400">For local development only. Published sites require the DNS TXT record.</span>
                    </div>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          {domains.data?.some((domain) => !domain.verified) ? (
            <div className="max-w-sm">
              <Input label="Local development token" value={manualToken} onChange={(event) => setManualToken(event.target.value)} hint="Only the token after chatbot-saas=. Click Verify again after filling it." />
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Install the widget</CardTitle>
          <CardDescription>Paste this script before the closing body tag on every page where the chatbot should appear.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start justify-between gap-3 rounded-lg bg-slate-900 p-4 text-slate-100">
            <code className="min-w-0 flex-1 break-all font-mono text-xs leading-relaxed">{embedCode}</code>
            <Button size="sm" variant="outline" onClick={() => void copyEmbed()} icon={<Copy className="h-4 w-4" />}>Copy</Button>
          </div>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-600 dark:text-slate-300">
            <li>Set the chatbot status to Active in the General tab.</li>
            <li>Add and verify the domain where the widget will run.</li>
            <li>Paste the script into your site template and publish it.</li>
            <li>Open your site and send a test message, then review it in Conversations.</li>
          </ol>
          <Button variant="ghost" size="sm" onClick={() => void domains.refetch()} icon={<RefreshCw className="h-4 w-4" />}>Refresh domains</Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Remove domain?"
        description={`${deleteTarget?.domain ?? 'This domain'} will no longer be allowed to load the widget.`}
        confirmLabel="Remove"
        destructive
        loading={deleting}
        onConfirm={() => void deleteDomain()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
