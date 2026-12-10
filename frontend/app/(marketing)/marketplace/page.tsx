'use client';

import { useApi } from '@/hooks/use-api';
import { Alert } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';
import { ProductCard } from '@/components/marketing/product-card';
import { MarketingCta } from '@/components/marketing/cta';
import type { Product } from '@/types';

export default function MarketplacePage() {
  const { data: products, loading, error } = useApi<Product[]>('/products');

  return (
    <>
      <section className="border-b border-slate-200 py-16 dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-white">Marketplace</h1>
          <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-300">
            Every published product and its current plan limits, loaded directly from the catalog.
          </p>
        </div>
      </section>

      <section className="mx-auto min-h-[40vh] max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        {loading ? <Spinner label="Loading the marketplace…" /> : null}
        {error ? <Alert tone="error" title="Could not load products">{error}</Alert> : null}
        {products && products.length === 0 ? (
          <EmptyState title="No products are live" description="Check back soon or compare plans once a product is published." />
        ) : null}
        {products && products.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        ) : null}
      </section>

      <MarketingCta />
    </>
  );
}
