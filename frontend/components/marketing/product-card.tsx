import Link from 'next/link';
import { ArrowUpRight, Check, MessageSquareText } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { buttonClasses } from '@/components/ui/button';
import { formatCurrency, formatNumber } from '@/lib/format';
import type { Product } from '@/types';

export function ProductCard({ product }: { product: Product }) {
  return (
    <Card id={product.id} className="flex h-full flex-col scroll-mt-24">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <CardTitle>{product.name}</CardTitle>
          <Badge tone="brand">{product.slug}</Badge>
        </div>
        <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">{product.description}</p>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-5">
        <div className="flex flex-wrap items-baseline gap-3">
          <span className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {formatCurrency(product.monthlyPrice, product.currency)}
          </span>
          <span className="text-sm text-slate-500 dark:text-slate-400">/ month</span>
          {product.yearlyPrice > 0 ? (
            <span className="text-sm text-slate-500 dark:text-slate-400">
              {formatCurrency(product.yearlyPrice, product.currency)} / year
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <MessageSquareText className="h-4 w-4 text-brand-600" />
          {formatNumber(product.limits.messages)} messages / month
        </div>
        <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
          {product.features.slice(0, 5).map((feature) => (
            <li key={feature} className="flex items-start gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </CardContent>
      <CardFooter className="justify-between">
        <Link href={`/pricing#${product.id}`} className={buttonClasses('outline', 'sm')}>Compare plans</Link>
        <Link href="/register" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-300">
          Get started <ArrowUpRight className="h-4 w-4" />
        </Link>
      </CardFooter>
    </Card>
  );
}
