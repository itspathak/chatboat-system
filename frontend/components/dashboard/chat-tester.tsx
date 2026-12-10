'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, RefreshCw, Send, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge, toneForStatus } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { api, errorMessage } from '@/lib/api';
import { ConfirmDialog } from '@/components/dashboard/confirm-dialog';
import type { ChatMessage, ChatSource, Conversation } from '@/types';

interface UiMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  sources?: ChatSource[];
  expert?: boolean;
}

function isExpert(sources: unknown): boolean {
  return typeof sources === 'object' && sources !== null && (sources as Record<string, unknown>).expert === true;
}

function toUiMessage(message: ChatMessage): UiMessage {
  return {
    id: message.id,
    role: message.role === 'user' ? 'user' : message.role === 'system' ? 'system' : 'assistant',
    content: message.content,
    expert: message.role === 'assistant' && isExpert(message.sources),
    sources: Array.isArray(message.sources) ? (message.sources as ChatSource[]) : undefined,
  };
}

function shortSession(id: string): string {
  return id.length > 12 ? `${id.slice(0, 6)}…${id.slice(-6)}` : id;
}

function lastSnippet(conversation: Conversation): string {
  const messages = conversation.messages ?? [];
  const last = messages[messages.length - 1];
  return last?.content ? last.content.slice(0, 90) : `${conversation.messageCount ?? 0} messages`;
}

export function ChatTester({
  chatbotId,
  chatbotName,
  welcomeMessage,
  status,
}: {
  chatbotId: string;
  chatbotName?: string;
  welcomeMessage?: string | null;
  status?: string;
}) {
  const toast = useToast();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Conversation | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null);
  const [clearTarget, setClearTarget] = useState(false);
  const [busyDelete, setBusyDelete] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadList = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoadingList(true);
    try {
      // Expert-only. Include in_progress so a chat does not disappear from the
      // inbox as soon as an expert replies to it.
      const query = new URLSearchParams({
        chatbotId,
        conversationType: 'expert',
        limit: '50',
      }).toString();
      const items = await api.get<Conversation[]>(`/conversations?${query}`);
      setConversations(items);
      setSelectedId((current) => {
        if (current && items.some((item) => item.id === current)) return current;
        return items[0]?.id ?? null;
      });
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setLoadingList(false);
    }
  }, [chatbotId, toast]);

  const loadDetail = useCallback(async (conversationId: string) => {
    try {
      const conversation = await api.get<Conversation>(`/conversations/${conversationId}`);
      setDetail((current) => (current?.id === conversationId && JSON.stringify(current.messages) === JSON.stringify(conversation.messages) ? current : conversation));
    } catch (caught) {
      toast.error(errorMessage(caught));
    }
  }, [toast]);

  useEffect(() => {
    setSelectedId(null);
    setDetail(null);
    void loadList(true);
  }, [chatbotId, loadList]);

  useEffect(() => {
    if (selectedId) void loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  // New visitor messages and expert replies show up on both sides automatically.
  useEffect(() => {
    const timer = window.setInterval(() => {
      void loadList();
      if (selectedId) void loadDetail(selectedId);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [loadList, loadDetail, selectedId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [detail?.messages?.length]);

  const sendReply = async () => {
    const text = input.trim();
    if (!text || !selectedId || sending) return;
    setSending(true);
    try {
      await api.post(`/conversations/${selectedId}/reply`, { message: text });
      setInput('');
      toast.success('Reply sent — the visitor will see it in the widget');
      await Promise.all([loadDetail(selectedId), loadList()]);
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setSending(false);
    }
  };

  const deleteConversation = async () => {
    if (!deleteTarget) return;
    setBusyDelete(true);
    try {
      await api.delete(`/conversations/${deleteTarget.id}`);
      toast.success('Conversation deleted');
      if (selectedId === deleteTarget.id) {
        setSelectedId(null);
        setDetail(null);
      }
      setDeleteTarget(null);
      await loadList();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setBusyDelete(false);
    }
  };

  const clearAll = async () => {
    setBusyDelete(true);
    try {
      const result = await api.delete<{ deleted: number }>(`/conversations/clear?chatbotId=${encodeURIComponent(chatbotId)}`);
      toast.success(`${result.deleted} human chat(s) cleared`);
      setSelectedId(null);
      setDetail(null);
      setClearTarget(false);
      await loadList(true);
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setBusyDelete(false);
    }
  };

  const selected = conversations.find((conversation) => conversation.id === selectedId) ?? null;
  const messages = (detail?.id === selectedId ? detail?.messages ?? [] : []).map(toUiMessage);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><MessageCircle className="h-5 w-5" /> Visitor inbox</CardTitle>
            <CardDescription>
              Only human chats appear here — conversations where a visitor clicked <strong>Talk to expert</strong>.
              Pick a visitor, type a reply, and it goes straight back to that visitor&apos;s widget.
              {chatbotName ? ` Chatbot: ${chatbotName}.` : ''} Select the same Bot ID used in your widget embed: {chatbotId}.
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void loadList(true);
                if (selectedId) void loadDetail(selectedId);
              }}
              icon={<RefreshCw className="h-4 w-4" />}
            >
              Refresh
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={!conversations.length || busyDelete}
              onClick={() => setClearTarget(true)}
              icon={<Trash2 className="h-4 w-4" />}
            >
              Clear all
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {status && status !== 'ACTIVE' ? (
          <Alert tone="info">This chatbot is {status.toLowerCase()}. Activate it in the General tab before visitors can chat.</Alert>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-[300px,1fr]">
          <div className="max-h-[520px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-950/40">
            {loadingList && !conversations.length ? <Spinner label="Loading conversations…" /> : null}
            {!loadingList && !conversations.length ? (
              <p className="p-4 text-sm text-slate-500 dark:text-slate-400">
                No visitor chats yet. {welcomeMessage ?? 'When someone uses the widget, their conversation will appear here.'}
              </p>
            ) : null}
            {conversations.map((conversation) => (
              <div
                key={conversation.id}
                className={`mb-1 flex items-start gap-1 rounded-lg border transition ${
                  conversation.id === selectedId
                    ? 'border-brand-500 bg-white shadow-sm dark:bg-slate-900'
                    : 'border-transparent hover:border-slate-200 hover:bg-white dark:hover:border-slate-700 dark:hover:bg-slate-900'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(conversation.id)}
                  className="min-w-0 flex-1 p-3 text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-slate-700 dark:text-slate-200">{shortSession(conversation.visitorSessionId)}</span>
                    {conversation.websiteHost ? <span className="block text-xs text-slate-500">{conversation.websiteHost}</span> : null}
                    {conversation.messages?.[0] ? <span className="block max-w-48 truncate text-xs text-slate-500">{conversation.messages[0].content}</span> : null}
                    <Badge tone={conversation.status === 'escalated' ? 'amber' : toneForStatus(conversation.status)}>
                      {conversation.status}
                    </Badge>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{lastSnippet(conversation)}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{conversation.messageCount ?? 0} messages</p>
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mt-2 mr-1 px-2"
                  aria-label={`Delete chat ${shortSession(conversation.visitorSessionId)}`}
                  onClick={() => setDeleteTarget(conversation)}
                  icon={<Trash2 className="h-4 w-4" />}
                />
              </div>
            ))}
          </div>

          <div className="flex min-h-[520px] flex-col rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/40">
            {!selected ? (
              <div className="flex flex-1 items-center justify-center p-6 text-sm text-slate-500 dark:text-slate-400">
                Select a visitor conversation to read and reply.
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                  <div>
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">Visitor {shortSession(selected.visitorSessionId)}</p>
                    <p className="font-mono text-[11px] text-slate-400">{selected.websiteHost ?? selected.visitorSessionId}</p>
                  </div>
                  <Badge tone={selected.status === 'escalated' ? 'amber' : toneForStatus(selected.status)}>{selected.status}</Badge>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {messages.length ? messages.map((message) => (
                    <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                        message.role === 'user' ? 'bg-brand-600 text-white' : 'bg-white text-slate-800 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                      }`}>
                        <div className="mb-1 flex items-center gap-2 opacity-70">
                          <Badge tone={message.role === 'user' ? 'brand' : 'slate'}>
                            {message.role === 'user' ? 'Visitor' : message.expert ? 'Expert (you)' : message.role === 'system' ? 'System' : 'Bot'}
                          </Badge>
                        </div>
                        {message.content}
                        {message.sources?.length ? (
                          <div className="mt-3 space-y-1 border-t border-slate-200 pt-2 text-xs opacity-70 dark:border-slate-700">
                            <p className="font-medium">Sources</p>
                            {message.sources.slice(0, 3).map((source, index) => (
                              <p key={`${message.id}-source-${index}`}>
                                • {source.url ? (
                                  <a href={source.url} target="_blank" rel="noreferrer" className="underline">{source.title ?? 'Website page'}</a>
                                ) : (source.title ?? 'Knowledge base')}
                                {source.excerpt ? `: ${source.excerpt.slice(0, 100)}` : ''}
                              </p>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  )) : (
                    <p className="text-center text-sm text-slate-500 dark:text-slate-400">No messages in this conversation yet.</p>
                  )}
                  {sending ? <Spinner label="Sending…" /> : null}
                  <div ref={bottomRef} />
                </div>

                <div className="flex gap-2 border-t border-slate-200 p-3 dark:border-slate-800">
                  <Input
                    aria-label="Reply to visitor"
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        void sendReply();
                      }
                    }}
                    placeholder="Type your reply to this visitor…"
                    maxLength={4000}
                    disabled={sending}
                  />
                  <Button onClick={() => void sendReply()} disabled={!input.trim() || sending} loading={sending} icon={<Send className="h-4 w-4" />}>
                    Send reply
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </CardContent>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this chat?"
        description="This visitor conversation and all its messages will be permanently removed."
        confirmLabel="Delete"
        destructive
        loading={busyDelete}
        onConfirm={() => void deleteConversation()}
        onClose={() => setDeleteTarget(null)}
      />
      <ConfirmDialog
        open={clearTarget}
        title="Clear all human chats?"
        description="Every Talk to expert conversation for this chatbot will be permanently deleted. Website Q&A history is not affected."
        confirmLabel="Clear all"
        destructive
        loading={busyDelete}
        onConfirm={() => void clearAll()}
        onClose={() => setClearTarget(false)}
      />
    </Card>
  );
}
