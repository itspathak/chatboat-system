import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import { buttonClasses } from '@/components/ui/button';

export function Hero({ productCount }: { productCount?: number }) {
  return (
    <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800">
      <div className="grid-pattern absolute inset-0 opacity-60" />
      <div className="absolute left-1/2 top-[-12rem] h-96 w-96 -translate-x-1/2 rounded-full bg-brand-400/20 blur-3xl" />
      <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 dark:border-brand-900 dark:bg-brand-950 dark:text-brand-200">
            <Sparkles className="h-3.5 w-3.5" />
            AI answers grounded in your content
          </span>
          <h1 className="mt-6 text-4xl font-semibold tracking-tight text-slate-900 sm:text-6xl dark:text-white">
            A chatbot that actually knows your business
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600 dark:text-slate-300">
            Turn your docs, FAQs and website into a helpful assistant for every visitor. Configure it once, embed it anywhere, and watch the conversations come in.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/register" className={buttonClasses('primary', 'lg')}>
              Start building free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/marketplace" className={buttonClasses('outline', 'lg')}>
              Explore products
            </Link>
          </div>
          {typeof productCount === 'number' ? (
            <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
              {productCount} {productCount === 1 ? 'product' : 'products'} available in the marketplace
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
