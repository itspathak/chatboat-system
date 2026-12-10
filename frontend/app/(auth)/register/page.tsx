'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthCard } from '@/components/layout/auth-card';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', password: '', businessName: '', businessCategory: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (key: keyof typeof form) => (event: ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await register({
        name: form.name,
        email: form.email,
        password: form.password,
        ...(form.businessName.trim() ? { businessName: form.businessName.trim() } : {}),
        ...(form.businessCategory.trim() ? { businessCategory: form.businessCategory.trim() } : {}),
      });
      toast.success('Account created. Check your inbox to verify your email.');
      router.push('/dashboard');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard
      title="Create your account"
      subtitle="Set up a business and launch your first chatbot."
      footer={<span>Already registered? <Link href="/login" className="font-medium text-brand-600 hover:underline dark:text-brand-300">Sign in</Link></span>}
    >
      <form onSubmit={submit} className="space-y-4">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <Input label="Your name" required minLength={2} value={form.name} onChange={update('name')} autoComplete="name" />
        <Input label="Work email" type="email" required value={form.email} onChange={update('email')} autoComplete="email" />
        <Input label="Password" type="password" required minLength={8} value={form.password} onChange={update('password')} autoComplete="new-password" hint="At least 8 characters, including a letter and a number." />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Business name" value={form.businessName} onChange={update('businessName')} hint="Optional for now" />
          <Input label="Category" value={form.businessCategory} onChange={update('businessCategory')} hint="Optional" />
        </div>
        <Button type="submit" className="w-full" loading={busy}>Create account</Button>
      </form>
    </AuthCard>
  );
}
