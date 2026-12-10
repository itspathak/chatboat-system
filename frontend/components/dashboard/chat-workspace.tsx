'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Bot } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge, toneForStatus } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { useApi } from '@/hooks/use-api';
import { ChatTester } from './chat-tester';
import type { Chatbot } from '@/types';

export function ChatWorkspace() {
  const bots = useApi<Chatbot[]>('/chatbots');
  const [selectedId, setSelectedId] = useState<string>('');

  const activeBots = useMemo(() => (bots.data ?? []).filter((bot) => bot.status === 'ACTIVE'), [bots.data]);

  useEffect(() => {
    if (selectedId) return;
    const first = activeBots[0] ?? bots.data?.[0];
    if (first) setSelectedId(first.id);
  }, [activeBots, bots.data, selectedId]);

  const selected = (bots.data ?? []).find((bot) => bot.id === selectedId) ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Chat</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Visitors appear here when they start an expert chat. Select a conversation to reply in their website widget.
        </p>
      </div>

      {bots.error ? <Alert tone="error" title="Could not load chatbots">{bots.error}</Alert> : null}
      {bots.loading ? <Spinner label="Loading chatbots…" /> : null}

      {bots.data && bots.data.length === 0 ? (
        <Card>
          <CardHeader><CardTitle>No chatbots yet</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm text-slate-500 dark:text-slate-400">
            <p>Create a chatbot first, add knowledge, then activate it to start chatting.</p>
            <Link href="/dashboard/chatbots" className="inline-flex items-center gap-2 font-medium text-brand-600 hover:underline dark:text-brand-300">
              <Bot className="h-4 w-4" /> Go to chatbots
            </Link>
          </CardContent>
        </Card>
      ) : null}

      {selected ? (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-6">
              <div className="flex items-center gap-3">
                <label htmlFor="chatbot-select" className="text-sm font-medium text-slate-700 dark:text-slate-300">Chatbot</label>
                <select
                  id="chatbot-select"
                  value={selected.id}
                  onChange={(event) => setSelectedId(event.target.value)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {(bots.data ?? []).map((bot) => (
                    <option key={bot.id} value={bot.id}>{bot.name} — {bot.id} — {bot.status}</option>
                  ))}
                </select>
                <Badge tone={toneForStatus(selected.status)}>{selected.status}</Badge>
              </div>
              <Link href={`/dashboard/chatbots/${selected.id}`} className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-300">
                Configure chatbot →
              </Link>
            </CardContent>
          </Card>

          <ChatTester
            chatbotId={selected.id}
            chatbotName={selected.name}
            welcomeMessage={selected.welcomeMessage}
            status={selected.status}
          />
        </div>
      ) : null}
    </div>
  );
}
