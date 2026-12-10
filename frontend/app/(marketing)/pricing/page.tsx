'use client';

import { useApi } from '@/hooks/use-api';
import { Alert } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';
import { PricingTable } from '@/components/marketing/pricing-table';
import { MarketingCta } from '@/components/marketing/cta';
import type { Product } from '@/types';

export default function PricingPage() {
  const { data: products, loading, error } = useApi<Product[]>('/products');

  return (
    <>
      <section className="border-b border-slate-200 py-16 text-center dark:border-slate-800">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl dark:text-white">Simple, usage-based pricing</h1>
          <p className="mt-4 text-lg text-slate-600 dark:text-slate-300">Choose monthly or yearly billing and compare the plans available for each product.</p>
        </div>
      </section>

      <section className="mx-auto min-h-[40vh] max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        {loading ? <Spinner label="Loading plans…" /> : null}
        {error ? <Alert tone="error" title="Could not load plans">{error}</Alert> : null}
        {products && products.length === 0 ? <EmptyState title="No plans available" description="Plans will appear once products are published." /> : null}
        {products && products.length > 0 ? <PricingTable products={products} /> : null}
      </section>

      <MarketingCta />
    </>
  );
}
