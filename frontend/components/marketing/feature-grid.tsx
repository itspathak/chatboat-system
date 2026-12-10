import { BookOpenText, ChartNoAxesCombined, Globe2, Palette, ShieldCheck, Zap } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

const capabilities = [
  {
    title: 'Train on your content',
    description: 'Add manual answers, upload documents or let the crawler read your public pages.',
    icon: BookOpenText,
  },
  {
    title: 'Brand it your way',
    description: 'Set your colors, greeting, suggestions and launcher position from one place.',
    icon: Palette,
  },
  {
    title: 'Embed in minutes',
    description: 'Verify your domains, copy one script tag and the widget is live on your site.',
    icon: Globe2,
  },
  {
    title: 'See every conversation',
    description: 'Review visitor questions, assistant replies and source attribution in one inbox.',
    icon: ChartNoAxesCombined,
  },
  {
    title: 'Stay in control',
    description: 'Suspend a bot, rotate domains and manage access from a multi-tenant dashboard.',
    icon: ShieldCheck,
  },
  {
    title: 'Scale with usage',
    description: 'Plans track messages, tokens, documents and crawled pages in real time.',
    icon: Zap,
  },
];

export function FeatureGrid({ productFeatures = [] }: { productFeatures?: string[] }) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">Everything you need to launch</h2>
        <p className="mt-3 text-slate-600 dark:text-slate-300">From knowledge to installation, the whole workflow lives in one dashboard.</p>
      </div>
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {capabilities.map(({ title, description, icon: Icon }) => (
          <Card key={title} className="transition hover:-translate-y-0.5 hover:shadow-soft">
            <CardContent className="space-y-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="font-semibold text-slate-900 dark:text-white">{title}</h3>
              <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      {productFeatures.length > 0 ? (
        <div className="mt-10 flex flex-wrap gap-2">
          {Array.from(new Set(productFeatures)).map((feature) => (
            <span key={feature} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              {feature}
            </span>
          ))}
        </div>
      ) : null}
    </section>
  );
}
