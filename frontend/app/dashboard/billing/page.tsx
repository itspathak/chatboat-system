import { PageHeader } from '@/components/layout/page-header';
import { BillingPanel } from '@/components/dashboard/billing-panel';

export default function BillingPage() {
  return (
    <>
      <PageHeader title="Billing & plan" description="Manage your subscription, usage and payment history." />
      <BillingPanel />
    </>
  );
}
