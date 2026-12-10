'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, MessageSquare, RefreshCw, Search, Send, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable, type Column } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/dashboard/confirm-dialog';
import { useApi, usePagedApi } from '@/hooks/use-api';
import { api, buildQuery, errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { Conversation, ConversationType } from '@/types';

function isExpertReply(sources: unknown): boolean {
  return typeof sources === 'object' && sources !== null && (sources as Record<string, unknown>).expert === true;
}

function statusLabel(status: string): string {
  if (status === 'escalated') return 'Waiting for expert';
  if (status === 'in_progress') return 'Expert replying';
  return status;
}

export function ConversationsPanel({ chatbotId, admin = false }: { chatbotId?: string; admin?: boolean }) {
  const toast = useToast();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reply, setReply] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  // Expert inbox and AI history are separate views. The default inbox never
  // mixes website Q&A into human conversations.
  const [conversationType, setConversationType] = useState<ConversationType>('expert');

  const path = `/conversations${buildQuery({ chatbotId, search, page, limit: 20, conversationType })}`;
  const list = usePagedApi<Conversation[]>(path, 5000);
  const detail = useApi<Conversation>(selectedId ? `/conversations/${selectedId}` : null, conversationType === 'expert' ? 3000 : undefined);

  const columns: Array<Column<Conversation>> = [
    {
      key: 'visitor',
      label: 'Visitor',
      render: (conversation) => (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <p className="font-medium text-slate-800 dark:text-slate-100">{conversation.visitorName || 'Anonymous visitor'}</p>
            {conversation.status === 'escalated' || conversation.status === 'in_progress' ? (
              <Badge tone={conversation.status === 'escalated' ? 'amber' : 'blue'}>
                {statusLabel(conversation.status)}
              </Badge>
            ) : null}
          </div>
          <p className="text-xs text-slate-400">{conversation.visitorEmail || conversation.visitorSessionId}</p>
          {conversation.websiteHost ? <p className="text-xs text-slate-400">{conversation.websiteHost}</p> : null}
        </div>
      ),
    },
    { key: 'chatbot', label: 'Chatbot', render: (conversation) => conversation.chatbot?.name ?? '—' },
    ...(admin
      ? [{ key: 'owner', label: 'Owner', render: (conversation: Conversation) => conversation.chatbot?.owner?.email ?? '—' }]
      : []),
    { key: 'messages', label: 'Messages', render: (conversation) => String(conversation._count?.messages ?? conversation.messageCount ?? 0) },
    { key: 'preview', label: 'Last message', render: (conversation) => <span className="line-clamp-2 max-w-52">{conversation.messages?.[0]?.content ?? '—'}</span> },
    { key: 'lastMessageAt', label: 'Last activity', render: (conversation) => formatDate(conversation.lastMessageAt ?? conversation.createdAt, true) },
    {
      key: 'actions',
      label: 'Actions',
      render: (conversation) => (
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setSelectedId(conversation.id)}>View</Button>
          <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(conversation)} icon={<Trash2 className="h-4 w-4" />}>Delete</Button>
        </div>
      ),
    },
  ];

  const deleteConversation = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/conversations/${deleteTarget.id}`);
      toast.success('Conversation deleted');
      if (selectedId === deleteTarget.id) setSelectedId(null);
      setDeleteTarget(null);
      void list.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setDeleting(false);
    }
  };

  const sendReply = async () => {
    if (!selectedId || !reply.trim() || sendingReply) return;
    setSendingReply(true);
    try {
      await api.post(`/conversations/${selectedId}/reply`, { message: reply.trim() });
      setReply('');
      toast.success('Reply sent to the visitor');
      await Promise.all([detail.refetch(), list.refetch()]);
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>{conversationType === 'expert' ? 'Expert conversations' : 'AI conversation history'}</CardTitle>
              <CardDescription>
                {conversationType === 'expert'
                  ? 'Talk to expert sessions. Website Q&A history is kept separately and is not shown here.'
                  : 'Website assistant Q&A history. These conversations are read-only and are never assigned to an expert.'}
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={conversationType === 'expert' ? 'primary' : 'outline'}
                onClick={() => {
                  setConversationType('expert');
                  setSelectedId(null);
                  setPage(1);
                }}
              >
                Expert inbox
              </Button>
              <Button
                size="sm"
                variant={conversationType === 'ai' ? 'primary' : 'outline'}
                onClick={() => {
                  setConversationType('ai');
                  setSelectedId(null);
                  setPage(1);
                }}
              >
                AI history
              </Button>
              <Button variant="outline" size="sm" onClick={() => void list.refetch()} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <Input label="Search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Email, session ID or message text" />
            </div>
            <div className="flex items-end gap-2">
              <Button variant="outline" onClick={() => { setSearch(searchInput); setPage(1); }} icon={<Search className="h-4 w-4" />}>Search</Button>
              <Button variant="ghost" onClick={() => { setSearchInput(''); setSearch(''); setPage(1); }}>Clear</Button>
            </div>
          </div>

          {list.error ? <Alert tone="error" title="Could not load conversations">{list.error}</Alert> : null}
          {list.loading ? <Spinner label="Loading conversations…" /> : (
            <DataTable
              columns={columns}
              rows={list.data ?? []}
              keyOf={(conversation) => conversation.id}
              empty={conversationType === 'expert' ? 'No expert conversations yet.' : 'No AI conversations yet.'}
            />
          )}

          <div className="flex items-center justify-between gap-3 text-sm text-slate-500 dark:text-slate-400">
            <span>{list.meta?.total !== undefined ? `${list.meta.total} total` : ''}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} icon={<ChevronLeft className="h-4 w-4" />}>Previous</Button>
              <Button size="sm" variant="outline" disabled={!list.meta?.total || page * 20 >= list.meta.total} onClick={() => setPage((current) => current + 1)} icon={<ChevronRight className="h-4 w-4" />}>Next</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {selectedId ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle>Conversation detail</CardTitle>
                  <Badge tone={detail.data?.conversationType === 'expert' ? 'blue' : 'slate'}>
                    {detail.data?.conversationType === 'expert' ? 'expert' : 'AI'}
                  </Badge>
                  {detail.data?.status === 'escalated' ? <Badge tone="amber">Waiting for expert</Badge> : null}
                  {detail.data?.status === 'in_progress' ? <Badge tone="blue">Expert replying</Badge> : null}
                </div>
                <CardDescription>{detail.data?.visitorEmail || detail.data?.visitorSessionId || selectedId}</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedId(null)}>Close</Button>
            </div>
          </CardHeader>
          <CardContent>
            {detail.error ? <Alert tone="error" title="Could not load conversation">{detail.error}</Alert> : null}
            {detail.loading ? <Spinner label="Loading messages…" /> : null}
            <div className="space-y-3">
              {(detail.data?.messages ?? []).map((message) => {
                const expert = isExpertReply(message.sources);
                const isUser = message.role === 'user';
                const isSystem = message.role === 'system';
                const bubbleClass = isUser
                  ? 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
                  : isSystem
                    ? 'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100'
                    : expert
                      ? 'bg-indigo-50 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-100'
                      : 'bg-brand-600 text-white';
                return (
                  <div key={message.id} className={`flex ${isUser || isSystem ? 'justify-start' : 'justify-end'}`}>
                    <div className={`max-w-[85%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap ${bubbleClass}`}>
                      <div className="mb-1 flex items-center gap-2 text-xs opacity-70">
                        <Badge tone={isSystem ? 'amber' : expert ? 'blue' : isUser ? 'slate' : 'brand'}>
                          {expert ? 'expert' : message.role}
                        </Badge>
                        <span>{formatDate(message.createdAt, true)}</span>
                      </div>
                      {message.content}
                    </div>
                  </div>
                );
              })}
              {detail.data && detail.data.messages?.length === 0 ? <p className="text-sm text-slate-500 dark:text-slate-400">This conversation has no messages.</p> : null}
            </div>

            {detail.data?.conversationType === 'expert' ? (
              <div className="mt-5 space-y-2 border-t border-slate-200 pt-4 dark:border-slate-700">
                <Input
                  label="Reply as expert"
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  placeholder="Type your reply to the visitor…"
                  hint="Your reply appears inside the visitor's widget chat instantly."
                />
                <Button
                  size="sm"
                  onClick={() => void sendReply()}
                  disabled={!reply.trim() || sendingReply}
                  icon={<Send className="h-4 w-4" />}
                >
                  {sendingReply ? 'Sending…' : 'Send reply'}
                </Button>
              </div>
            ) : detail.data ? (
              <p className="mt-5 border-t border-slate-200 pt-4 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                AI conversation history is read-only. Only Talk to expert sessions can receive expert replies.
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete conversation?"
        description="The conversation and all of its messages will be permanently removed."
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => void deleteConversation()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
