'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Bot, CreditCard, FileText, Globe2, MessageCircle, MessageSquare, Palette, RefreshCw, Settings2, Building2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge, toneForStatus } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Tabs } from '@/components/ui/tabs';
import { useApi } from '@/hooks/use-api';
import { formatDate } from '@/lib/format';
import { AppearancePanel } from './appearance-panel';
import { BillingPanel } from './billing-panel';
import { BusinessPanel } from './business-panel';
import { ChatTester } from './chat-tester';
import { ConversationsPanel } from './conversations-panel';
import { GeneralPanel } from './general-panel';
import { InstallationPanel } from './installation-panel';
import { KnowledgePanel } from './knowledge-panel';
import type { Chatbot } from '@/types';

const tabs = [
  { id: 'general', label: 'General', icon: <Settings2 className="h-4 w-4" /> },
  { id: 'business', label: 'Business', icon: <Building2 className="h-4 w-4" /> },
  { id: 'knowledge', label: 'Knowledge', icon: <FileText className="h-4 w-4" /> },
  { id: 'appearance', label: 'Appearance', icon: <Palette className="h-4 w-4" /> },
  { id: 'chat', label: 'Chat', icon: <MessageCircle className="h-4 w-4" /> },
  { id: 'installation', label: 'Installation', icon: <Globe2 className="h-4 w-4" /> },
  { id: 'conversations', label: 'Conversations', icon: <MessageSquare className="h-4 w-4" /> },
  { id: 'billing', label: 'Billing', icon: <CreditCard className="h-4 w-4" /> },
];

export function ChatbotDetail({ chatbotId }: { chatbotId: string }) {
  const bot = useApi<Chatbot>(`/chatbots/${chatbotId}`);
  const [tab, setTab] = useState('general');

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link href="/dashboard/chatbots" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-300">
            <ArrowLeft className="h-4 w-4" /> All chatbots
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{bot.data?.name ?? 'Chatbot'}</h1>
            {bot.data ? <Badge tone={toneForStatus(bot.data.status)}>{bot.data.status}</Badge> : null}
          </div>
          <p className="mt-1 font-mono text-xs text-slate-400">{chatbotId}</p>
          {bot.data ? <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Updated {formatDate(bot.data.updatedAt, true)}</p> : null}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void bot.refetch()} icon={<RefreshCw className="h-4 w-4" />}>Reload</Button>
          <Link href={`/dashboard/chatbots/${chatbotId}#installation`} className={buttonClasses('primary', 'sm')} onClick={() => setTab('installation')}>
            <Bot className="h-4 w-4" /> Install widget
          </Link>
        </div>
      </div>

      {bot.error ? <Alert tone="error" title="Could not load chatbot">{bot.error}</Alert> : null}
      {bot.loading ? <Spinner label="Loading chatbot configuration…" /> : null}

      {bot.data ? (
        <>
          <Tabs items={tabs} value={tab} onChange={setTab} className="mb-6" />
          <div className="animate-fade-in">
            {tab === 'general' ? <GeneralPanel chatbot={bot.data} onSaved={() => void bot.refetch()} /> : null}
            {tab === 'business' ? <BusinessPanel chatbot={bot.data} onSaved={() => void bot.refetch()} /> : null}
            {tab === 'knowledge' ? <KnowledgePanel chatbotId={chatbotId} /> : null}
            {tab === 'appearance' ? <AppearancePanel chatbot={bot.data} onSaved={() => void bot.refetch()} /> : null}
            {tab === 'chat' ? <ChatTester chatbotId={chatbotId} chatbotName={bot.data.name} welcomeMessage={bot.data.welcomeMessage} status={bot.data.status} /> : null}
            {tab === 'installation' ? <InstallationPanel chatbot={bot.data} /> : null}
            {tab === 'conversations' ? <ConversationsPanel chatbotId={chatbotId} /> : null}
            {tab === 'billing' ? <BillingPanel /> : null}
          </div>
        </>
      ) : null}
    </>
  );
}
