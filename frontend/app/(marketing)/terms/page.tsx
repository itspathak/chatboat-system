import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Terms of service' };

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 px-4 py-16 text-sm leading-relaxed text-slate-600 sm:px-6 lg:px-8 dark:text-slate-300">
      <h1 className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-white">Terms of service</h1>
      <section>
        <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-white">1. Accounts</h2>
        <p>You are responsible for the accuracy of the information on your account and for activity performed with your credentials. Keep passwords and API tokens confidential and notify the operator of unauthorized use.</p>
      </section>
      <section>
        <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-white">2. Acceptable use</h2>
        <p>Use the service only with content and websites you are authorized to process. Do not attempt to bypass usage limits, domain verification or access controls.</p>
      </section>
      <section>
        <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-white">3. Your content</h2>
        <p>You retain responsibility for the documents, instructions and website pages you submit as knowledge sources, and for the answers your chatbot provides to visitors.</p>
      </section>
      <section>
        <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-white">4. Subscriptions and payments</h2>
        <p>Paid plans are billed through the configured payment provider. Plan limits, renewal dates and payment history are shown in the billing section of the dashboard.</p>
      </section>
      <section>
        <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-white">5. Availability</h2>
        <p>The service is provided as configured by the operator. Scheduled maintenance, provider outages and plan limits may affect availability.</p>
      </section>
    </article>
  );
}
