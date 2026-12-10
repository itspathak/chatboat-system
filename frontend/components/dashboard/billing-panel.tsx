'use client';

import { useState } from 'react';
import { CreditCard, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge, toneForStatus } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable, type Column } from '@/components/ui/table';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/dashboard/confirm-dialog';
import { UsageBars } from '@/components/dashboard/usage-bars';
import { useApi } from '@/hooks/use-api';
import { api, errorMessage } from '@/lib/api';
import { formatCurrency, formatDate, formatNumber } from '@/lib/format';
import type { Billing, CheckoutResponse, Payment, Plan, Product } from '@/types';

const CHECKOUT_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    if (document.querySelector(`script[src="${CHECKOUT_SCRIPT}"]`)) {
      resolve(false);
      return;
    }
    const script = document.createElement('script');
    script.src = CHECKOUT_SCRIPT;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function BillingPanel() {
  const toast = useToast();
  const billing = useApi<Billing>('/subscriptions/billing');
  const products = useApi<Product[]>('/products');
  const [checkoutPlanId, setCheckoutPlanId] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const plans = (products.data ?? []).flatMap((product) =>
    product.plans.map((plan) => ({ plan, productName: product.name })),
  );

  const checkout = async (plan: Plan) => {
    setCheckoutPlanId(plan.id);
    try {
      const order = await api.post<CheckoutResponse>('/subscriptions/checkout', {
        planId: plan.id,
        isUpgrade: Boolean(billing.data?.subscription?.usable),
      });
      const ready = await loadRazorpay();
      if (!ready || !window.Razorpay) throw new Error('Razorpay checkout could not be loaded');
      const razorpay = new window.Razorpay({
        key: order.keyId,
        subscription_id: order.subscriptionId,
        name: 'Chatbot SaaS',
        description: order.planName,
        currency: order.currency,
        theme: { color: '#4f46e5' },
        modal: {
          ondismiss: () => setCheckoutPlanId(null),
        },
        handler: async (response) => {
          try {
            await api.post('/subscriptions/verify', {
              subscriptionId: response.razorpay_subscription_id ?? order.subscriptionId,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });
            toast.success('Payment verified. Your plan is active.');
            void billing.refetch();
          } catch (caught) {
            toast.error(errorMessage(caught));
          } finally {
            setCheckoutPlanId(null);
          }
        },
      });
      razorpay.open();
    } catch (caught) {
      toast.error(errorMessage(caught));
      setCheckoutPlanId(null);
    }
  };

  const cancel = async () => {
    if (!billing.data?.subscription) return;
    setCancelling(true);
    try {
      await api.post(`/subscriptions/${billing.data.subscription.subscriptionId}/cancel`, {});
      toast.success('Subscription cancelled');
      setCancelOpen(false);
      void billing.refetch();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setCancelling(false);
    }
  };

  const paymentColumns: Array<Column<Payment>> = [
    { key: 'invoice', label: 'Invoice', render: (payment) => payment.invoiceNumber ?? '—' },
    { key: 'amount', label: 'Amount', render: (payment) => formatCurrency(payment.amount, payment.currency) },
    { key: 'status', label: 'Status', render: (payment) => <Badge tone={toneForStatus(payment.status)}>{payment.status}</Badge> },
    { key: 'method', label: 'Method', render: (payment) => payment.method ?? '—' },
    { key: 'paidAt', label: 'Paid at', render: (payment) => formatDate(payment.paidAt ?? payment.createdAt, true) },
    {
      key: 'receipt',
      label: 'Receipt',
      render: (payment) => payment.receiptUrl ? <a href={payment.receiptUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-600 hover:underline dark:text-brand-300">Open <ExternalLink className="h-3.5 w-3.5" /></a> : '—',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={() => void billing.refetch()} icon={<RefreshCw className="h-4 w-4" />}>Refresh billing</Button>
      </div>

      {billing.error ? <Alert tone="error" title="Could not load billing">{billing.error}</Alert> : null}
      {products.error ? <Alert tone="error" title="Could not load plans">{products.error}</Alert> : null}
      {billing.loading ? <Spinner label="Loading billing details…" /> : null}

      {billing.data ? (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Current subscription</CardTitle>
                <CardDescription>Plan, status and renewal details.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {billing.data.subscription ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-lg font-semibold text-slate-900 dark:text-white">{billing.data.subscription.planName}</span>
                      <Badge tone={toneForStatus(billing.data.subscription.status)}>{billing.data.subscription.status}</Badge>
                    </div>
                    <div className="grid gap-3 text-sm sm:grid-cols-2">
                      <p className="text-slate-600 dark:text-slate-300">Price: {formatCurrency(billing.data.subscription.price, billing.data.subscription.currency)}</p>
                      <p className="text-slate-600 dark:text-slate-300">Renews: {formatDate(billing.data.subscription.currentPeriodEnd)}</p>
                      <p className="text-slate-600 dark:text-slate-300">Messages: {formatNumber(billing.data.subscription.limits.messages)}</p>
                      <p className="text-slate-600 dark:text-slate-300">Chatbots: {formatNumber(billing.data.subscription.limits.chatbots)}</p>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                      <ShieldCheck className="h-4 w-4" />
                      {billing.data.subscription.usable ? 'This subscription is active and usable.' : 'This subscription is not currently usable.'}
                    </div>
                    <Button variant="danger" size="sm" onClick={() => setCancelOpen(true)}>Cancel subscription</Button>
                  </>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">You do not have a subscription yet. Choose a plan below.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Usage this period</CardTitle>
                <CardDescription>Started {formatDate(billing.data.usage.periodStart)}.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <UsageBars currentPeriod={billing.data.usage} limits={billing.data.subscription?.limits ?? null} />
                <p className="text-xs text-slate-500 dark:text-slate-400">Estimated AI cost: {formatCurrency(billing.data.usage.estimatedCost, 'USD')}</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Available plans</CardTitle>
              <CardDescription>Payments are processed securely through Razorpay.</CardDescription>
            </CardHeader>
            <CardContent>
              {products.loading ? <Spinner label="Loading plans…" /> : null}
              {plans.length === 0 ? <p className="text-sm text-slate-500 dark:text-slate-400">No plans are currently published.</p> : null}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {plans.map(({ plan, productName }) => (
                  <div key={plan.id} className="rounded-xl border border-slate-200 p-5 dark:border-slate-800">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{productName}</p>
                    <h3 className="mt-1 font-semibold text-slate-900 dark:text-white">{plan.name}</h3>
                    <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{formatCurrency(plan.price, plan.currency)}<span className="ml-1 text-xs font-normal text-slate-500">/{plan.billingCycle === 'MONTHLY' ? 'month' : 'year'}</span></p>
                    <ul className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <li>{formatNumber(plan.limits.messages)} messages</li>
                      <li>{formatNumber(plan.limits.documents)} documents</li>
                      <li>{formatNumber(plan.limits.chatbots)} chatbots</li>
                    </ul>
                    <Button className="mt-4 w-full" size="sm" onClick={() => void checkout(plan)} loading={checkoutPlanId === plan.id} icon={<CreditCard className="h-4 w-4" />}>Choose plan</Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Payment history</CardTitle>
              <CardDescription>Receipts and payment attempts for your account.</CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable columns={paymentColumns} rows={billing.data.payments} keyOf={(payment) => payment.id} empty="No payments recorded yet." />
            </CardContent>
          </Card>
        </>
      ) : null}

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel subscription?"
        description="Your chatbots will be suspended when the subscription is cancelled."
        confirmLabel="Cancel subscription"
        destructive
        loading={cancelling}
        onConfirm={() => void cancel()}
        onClose={() => setCancelOpen(false)}
      />
    </div>
  );
}
