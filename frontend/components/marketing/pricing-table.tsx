'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { buttonClasses } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatCurrency, formatNumber } from '@/lib/format';
import type { BillingCycle, Product } from '@/types';

export function PricingTable({ products }: { products: Product[] }) {
  const [cycle, setCycle] = useState<BillingCycle>('MONTHLY');

  return (
    <div>
      <div className="mx-auto flex w-fit items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {(['MONTHLY', 'YEARLY'] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setCycle(option)}
            className={cn(
              'rounded-full px-5 py-2 text-sm font-medium transition',
              cycle === option
                ? 'bg-brand-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
            )}
          >
            {option === 'MONTHLY' ? 'Monthly' : 'Yearly'}
          </button>
        ))}
      </div>

      <div className="mt-10 space-y-12">
        {products.map((product) => {
          const plans = product.plans.filter((plan) => plan.billingCycle === cycle);
          const displayPrice = cycle === 'MONTHLY' ? product.monthlyPrice : product.yearlyPrice;
          return (
            <section key={product.id} id={product.id} className="scroll-mt-24">
              <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{product.name}</h2>
                  <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">{product.description}</p>
                </div>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  From <span className="font-semibold text-slate-900 dark:text-white">{formatCurrency(displayPrice, product.currency)}</span>
                  {cycle === 'YEARLY' ? ' / year' : ' / month'}
                </p>
              </div>
              {plans.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 px-5 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  No {cycle.toLowerCase()} plans are published for this product yet.
                </p>
              ) : (
                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {plans.map((plan, index) => (
                    <Card key={plan.id} className={cn('flex h-full flex-col', index === 0 && 'border-brand-300 ring-1 ring-brand-200 dark:border-brand-800 dark:ring-brand-900')}>
                      <CardHeader>
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle>{plan.name}</CardTitle>
                          {index === 0 ? <Badge tone="brand"><Sparkles className="mr-1 h-3 w-3" />Popular</Badge> : null}
                        </div>
                        <div className="flex items-baseline gap-1 pt-2">
                          <span className="text-3xl font-semibold text-slate-900 dark:text-white">{formatCurrency(plan.price, plan.currency)}</span>
                          <span className="text-sm text-slate-500 dark:text-slate-400">{cycle === 'MONTHLY' ? '/ month' : '/ year'}</span>
                        </div>
                      </CardHeader>
                      <CardContent className="flex flex-1 flex-col gap-4">
                        <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
                          <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-500" />{formatNumber(plan.limits.messages)} messages</li>
                          <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-500" />{formatNumber(plan.limits.tokens)} tokens</li>
                          <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-500" />{formatNumber(plan.limits.documents)} documents</li>
                          <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-500" />{formatNumber(plan.limits.chatbots)} chatbots</li>
                        </ul>
                        <Link href={`/register?plan=${plan.id}`} className={buttonClasses(index === 0 ? 'primary' : 'outline', 'md', 'mt-auto w-full')}>
                          Choose {plan.name}
                        </Link>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
