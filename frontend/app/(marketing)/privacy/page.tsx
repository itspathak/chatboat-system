import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Privacy policy' };

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 px-4 py-16 text-sm leading-relaxed text-slate-600 sm:px-6 lg:px-8 dark:text-slate-300">
      <h1 className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-white">Privacy policy</h1>
      <section>
        <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-white">Information the platform stores</h2>
        <p>Account details, business settings, chatbot configuration, knowledge sources, conversation transcripts, usage counters and payment records are stored to operate the service and show you your dashboard.</p>
      </section>
      <section>
        <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-white">Session handling</h2>
        <p>Authentication uses an access token kept in browser storage and refresh credentials in httpOnly cookies. Signing out clears the local token and revokes the refresh session.</p>
      </section>
      <section>
        <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-white">Knowledge sources</h2>
        <p>Documents and crawled pages are processed to create searchable knowledge for the chatbots you own. You can remove a source from the knowledge panel at any time.</p>
      </section>
      <section>
        <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-white">Visitor conversations</h2>
        <p>Messages exchanged through an embedded widget are recorded against a visitor session so owners can review and improve answers. Avoid submitting sensitive personal information in chat.</p>
      </section>
      <section>
        <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-white">Payments</h2>
        <p>Subscription and payment details are handled by the configured payment provider. The dashboard stores provider identifiers, amounts, statuses and invoices.</p>
      </section>
    </article>
  );
}
