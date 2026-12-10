import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { buttonClasses } from '@/components/ui/button';
import { MarketingCta } from '@/components/marketing/cta';

export const metadata: Metadata = { title: 'About' };

export default function AboutPage() {
  return (
    <>
      <section className="border-b border-slate-200 py-16 dark:border-slate-800">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-white">About Chatbot SaaS</h1>
          <p className="mt-4 text-lg text-slate-600 dark:text-slate-300">
            We built a platform for teams that want a useful website assistant without stitching together separate tools for knowledge, deployment, analytics and billing.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl space-y-10 px-4 py-16 text-sm leading-relaxed text-slate-600 sm:px-6 lg:px-8 dark:text-slate-300">
        <div>
          <h2 className="mb-3 text-xl font-semibold text-slate-900 dark:text-white">What the platform does</h2>
          <p>
            A customer creates a business and a chatbot, trains it on documents or crawled pages, verifies the domains where it may run, and embeds a small script on a website. Visitors get answers grounded in that content, and the owner can review every conversation afterward.
          </p>
        </div>
        <div>
          <h2 className="mb-3 text-xl font-semibold text-slate-900 dark:text-white">How it is organized</h2>
          <p>
            The customer dashboard covers chatbots, knowledge, conversations, domains and subscriptions. A separate super-admin console manages users, businesses, catalog data, payments, AI usage and jobs across all tenants.
          </p>
        </div>
        <div>
          <h2 className="mb-3 text-xl font-semibold text-slate-900 dark:text-white">Get involved</h2>
          <Link href="/register" className={buttonClasses('primary', 'md')}>
            Create an account <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <MarketingCta />
    </>
  );
}
