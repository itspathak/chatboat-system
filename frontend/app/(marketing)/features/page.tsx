'use client';

import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { useApi } from '@/hooks/use-api';
import { Alert } from '@/components/ui/alert';
import { buttonClasses } from '@/components/ui/button';
import { MarketingCta } from '@/components/marketing/cta';
import type { Product } from '@/types';

export default function FeaturesPage() {
  const { data: products, error } = useApi<Product[]>('/products');
  const features = Array.from(new Set(products?.flatMap((product) => product.features) ?? []));

  return (
    <>
      <section className="border-b border-slate-200 py-20 dark:border-slate-800">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h1 className="text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl dark:text-white">One dashboard, every chatbot task</h1>
          <p className="mt-5 text-lg text-slate-600 dark:text-slate-300">
            Configure the assistant, feed it knowledge, verify where it can be embedded and review every conversation.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        {error ? <Alert tone="error" title="Could not load product features">{error}</Alert> : null}
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 p-8 dark:border-slate-800">
            <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">Knowledge that stays current</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Add answers manually, upload PDF, TXT, DOCX or CSV files, or start a crawler to index public pages. Every source reports its indexing status and can be retried or removed.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 p-8 dark:border-slate-800">
            <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">Deployment you control</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Manage verified domains, copy a single script tag, and switch a bot between draft, active and suspended states as needed.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 p-8 dark:border-slate-800">
            <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">Usage and billing in one place</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Track messages, tokens, documents and crawled pages against your plan limits, then manage subscriptions and payment history without leaving the dashboard.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 p-8 dark:border-slate-800">
            <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">Multi-tenant by design</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Each customer owns separate businesses, chatbots, knowledge bases and conversations. Administrators get a global view across all tenants.
            </p>
          </div>
        </div>

        {features.length > 0 ? (
          <div className="mt-12 rounded-2xl bg-brand-50 p-8 dark:bg-brand-950/40">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Included in published products</h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" />
                  {feature}
                </li>
              ))}
            </ul>
            <Link href="/marketplace" className={buttonClasses('primary', 'sm', 'mt-6')}>
              See products <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : null}
      </section>

      <MarketingCta />
    </>
  );
}
