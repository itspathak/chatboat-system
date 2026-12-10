'use client';

import Link from 'next/link';
import { useApi } from '@/hooks/use-api';
import { Alert } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonClasses } from '@/components/ui/button';
import { Hero } from '@/components/marketing/hero';
import { FeatureGrid } from '@/components/marketing/feature-grid';
import { ProductCard } from '@/components/marketing/product-card';
import { MarketingCta } from '@/components/marketing/cta';
import type { Product } from '@/types';

export default function HomePage() {
  const { data: products, loading, error } = useApi<Product[]>('/products');

  return (
    <>
      <Hero productCount={products?.length} />
      <FeatureGrid productFeatures={products?.flatMap((product) => product.features) ?? []} />

      <section className="border-y border-slate-200 bg-slate-50 py-20 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">Built for different teams</h2>
              <p className="mt-2 text-slate-600 dark:text-slate-300">Pick the product that matches how your customers reach you.</p>
            </div>
            <Link href="/marketplace" className={buttonClasses('outline', 'sm')}>View all products</Link>
          </div>
          {loading ? <Spinner label="Loading products…" /> : null}
          {error ? <Alert tone="error" title="Could not load products">{error}</Alert> : null}
          {products && products.length === 0 ? (
            <EmptyState title="No products published yet" description="Products appear here as soon as they are published by an administrator." />
          ) : null}
          {products && products.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {products.slice(0, 3).map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          ) : null}
        </div>
      </section>

      <MarketingCta />
    </>
  );












  
}
