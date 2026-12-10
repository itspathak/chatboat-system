'use client';

import Link from 'next/link';
import { Activity, Bot, CircleDollarSign, MessageSquare, RefreshCw, Users } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { BarChart } from '@/components/dashboard/bar-chart';
import { StatCard } from '@/components/dashboard/stat-card';
import { useApi } from '@/hooks/use-api';
import { formatCurrency, formatNumber } from '@/lib/format';
import type { AdminOverview } from '@/types';

export default function AdminOverviewPage() {
  const overview = useApi<AdminOverview>('/admin/overview');

  return (
    <>
      <PageHeader
        title="Admin overview"
        description="Platform-wide customers, revenue and AI activity."
        actions={<Button variant="outline" size="sm" onClick={() => void overview.refetch()} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>}
      />
      {overview.error ? <Alert tone="error" title="Could not load overview">{overview.error}</Alert> : null}
      {overview.loading ? <Spinner label="Loading platform overview…" /> : null}

      {overview.data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Customers" value={formatNumber(overview.data.customers)} hint={`${formatNumber(overview.data.suspendedUsers)} suspended`} icon={<Users className="h-5 w-5" />} />
            <StatCard label="Active subscriptions" value={formatNumber(overview.data.activeSubscriptions)} icon={<CircleDollarSign className="h-5 w-5" />} />
            <StatCard label="Chatbots" value={formatNumber(overview.data.chatbots)} icon={<Bot className="h-5 w-5" />} />
            <StatCard label="Conversations" value={formatNumber(overview.data.conversations)} icon={<MessageSquare className="h-5 w-5" />} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader><CardTitle>AI usage</CardTitle></CardHeader>
              <CardContent>
                <BarChart data={[
                  { label: 'Messages', value: overview.data.ai.messages },
                  { label: 'Tokens', value: overview.data.ai.tokens },
                ]} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Revenue</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between"><span className="text-slate-500 dark:text-slate-400">This month</span><span className="font-semibold text-slate-900 dark:text-white">{formatCurrency(overview.data.monthlyRecurringRevenue)}</span></div>
                <div className="flex items-center justify-between"><span className="text-slate-500 dark:text-slate-400">Total captured</span><span className="font-semibold text-slate-900 dark:text-white">{formatCurrency(overview.data.totalRevenue)}</span></div>
                <div className="flex items-center justify-between"><span className="text-slate-500 dark:text-slate-400">Failed payments</span><span className="font-semibold text-red-600 dark:text-red-400">{formatNumber(overview.data.failedPayments)}</span></div>
                <div className="flex items-center justify-between"><span className="text-slate-500 dark:text-slate-400">Estimated AI cost</span><span className="font-semibold text-slate-900 dark:text-white">{formatCurrency(overview.data.ai.estimatedCost, 'USD')}</span></div>
                <div className="flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-brand-700 dark:bg-brand-950/50 dark:text-brand-200"><Activity className="h-4 w-4" />Usage is recorded per chatbot.</div>
              </CardContent>
            </Card>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/admin/users" className={buttonClasses('outline', 'sm')}>Manage users</Link>
            <Link href="/admin/payments" className={buttonClasses('outline', 'sm')}>Review payments</Link>
            <Link href="/admin/jobs" className={buttonClasses('outline', 'sm')}>Inspect jobs</Link>
          </div>
        </>
      ) : null}
    </>
  );
}
