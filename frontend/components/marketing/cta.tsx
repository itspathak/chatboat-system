import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { buttonClasses } from '@/components/ui/button';

export function MarketingCta() {
  return (
    <section className="border-t border-slate-200 bg-slate-900 py-16 text-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center lg:px-8">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight">Ready to answer every visitor?</h2>
          <p className="mt-2 text-slate-300">Create your first chatbot and connect it to your website today.</p>
        </div>
        <Link href="/register" className={buttonClasses('primary', 'lg', 'bg-white text-slate-900 hover:bg-slate-100')}>
          Create your chatbot
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}
