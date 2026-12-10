'use client';

import Link from 'next/link';
import { Bot, MessageCircle, MessagesSquare, RefreshCw, Zap } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge, toneForStatus } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { BarChart } from '@/components/dashboard/bar-chart';
import { StatCard } from '@/components/dashboard/stat-card';
import { UsageBars } from '@/components/dashboard/usage-bars';
import { useApi } from '@/hooks/use-api';
import { formatCurrency, formatDate, formatNumber } from '@/lib/format';
import type { DashboardStats, UsageData } from '@/types';

export default function DashboardOverviewPage() {
  const stats = useApi<DashboardStats>('/chatbots/stats/overview');
  const usage = useApi<UsageData>('/usage');

  const refresh = () => {
    void stats.refetch();
    void usage.refetch();
  };

  return (
    <>
      <PageHeader
        title="Overview"
        description="Your chatbot activity and current plan usage."
        actions={<>
          <Button variant="outline" size="sm" onClick={refresh} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>
          <Link href="/dashboard/chatbots" className={buttonClasses('primary', 'sm')}>Manage chatbots</Link>
        </>}
      />

      {stats.error ? <Alert tone="error" title="Could not load dashboard stats">{stats.error}</Alert> : null}
      {usage.error ? <Alert tone="error" title="Could not load usage">{usage.error}</Alert> : null}

      {stats.loading ? <Spinner label="Loading your dashboard…" /> : null}

      {stats.data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Chatbots" value={formatNumber(stats.data.chatbots)} hint={`${formatNumber(stats.data.activeChatbots)} active`} icon={<Bot className="h-5 w-5" />} />
            <StatCard label="Conversations" value={formatNumber(stats.data.conversations)} icon={<MessageCircle className="h-5 w-5" />} />
            <StatCard label="Messages" value={formatNumber(stats.data.messages)} icon={<MessagesSquare className="h-5 w-5" />} />
            <StatCard label="Messages left" value={formatNumber(stats.data.remainingMessages)} icon={<Zap className="h-5 w-5" />} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Messages by chatbot</CardTitle>
              </CardHeader>
              <CardContent>
                {usage.loading ? <Spinner label="Loading usage…" /> : (
                  <BarChart
                    data={(usage.data?.chatbots ?? []).map((row) => ({
                      label: row.chatbot?.name ?? row.chatbotId,
                      value: row.messages,
                    }))}
                    emptyLabel="No messages recorded for this billing period."
                  />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Current period</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {usage.data ? <UsageBars currentPeriod={usage.data.currentPeriod} limits={usage.data.limits} /> : null}
                {stats.data.subscription ? (
                  <div className="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-700 dark:text-slate-200">{stats.data.subscription.planName}</span>
                      <Badge tone={toneForStatus(stats.data.subscription.status)}>{stats.data.subscription.status}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {stats.data.subscription.currentPeriodEnd
                        ? `Renews ${formatDate(stats.data.subscription.currentPeriodEnd)}`
                        : 'No renewal date recorded'}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No active subscription yet. <Link href="/dashboard/billing" className="font-medium text-brand-600 hover:underline dark:text-brand-300">Compare plans</Link>
                  </p>
                )}
                {usage.data ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Estimated AI cost: {formatCurrency(usage.data.currentPeriod.estimatedCost, 'USD')}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </>
  );
}
