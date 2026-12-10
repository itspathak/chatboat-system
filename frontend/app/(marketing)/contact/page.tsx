import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, KeyRound, LayoutDashboard, LifeBuoy } from 'lucide-react';
import { buttonClasses } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Contact' };

const destinations = [
  {
    title: 'Account and access',
    description: 'Sign in to manage your chatbots, domains and billing, or reset a password you have forgotten.',
    href: '/login',
    label: 'Go to sign in',
    icon: KeyRound,
    secondary: { href: '/forgot-password', label: 'Reset password' },
  },
  {
    title: 'Product questions',
    description: 'Compare published products and plan limits before you choose how to get started.',
    href: '/pricing',
    label: 'See pricing',
    icon: LifeBuoy,
    secondary: { href: '/features', label: 'See features' },
  },
  {
    title: 'Already a customer',
    description: 'Your dashboard contains conversation history, knowledge sources and support for your active bots.',
    href: '/dashboard',
    label: 'Open dashboard',
    icon: LayoutDashboard,
    secondary: { href: '/register', label: 'Create an account' },
  },
];

export default function ContactPage() {
  return (
    <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-white">Contact and help</h1>
      <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-300">
        This deployment does not publish a contact mailbox in its environment configuration. Use the direct links below to reach the right part of the application.
      </p>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {destinations.map(({ title, description, href, label, icon: Icon, secondary }) => (
          <div key={title} className="rounded-2xl border border-slate-200 p-6 dark:border-slate-800">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300"><Icon className="h-5 w-5" /></span>
            <h2 className="mt-4 font-semibold text-slate-900 dark:text-white">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>
            <div className="mt-5 flex flex-col gap-2">
              <Link href={href} className={buttonClasses('primary', 'sm')}>{label} <ArrowUpRight className="h-4 w-4" /></Link>
              <Link href={secondary.href} className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-300">{secondary.label}</Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
