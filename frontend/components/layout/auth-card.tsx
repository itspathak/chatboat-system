import Link from 'next/link';
import { Bot } from 'lucide-react';
import type { ReactNode } from 'react';

export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2 font-semibold text-slate-900 dark:text-white">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white"><Bot className="h-5 w-5" /></span>
          Chatbot SaaS
        </Link>
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-8 shadow-soft dark:border-slate-800 dark:bg-slate-900 sm:px-8">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h1>
          {subtitle ? <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p> : null}
          <div className="mt-6">{children}</div>
        </div>
        {footer ? <div className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">{footer}</div> : null}
      </div>
    </main>
  );
}
