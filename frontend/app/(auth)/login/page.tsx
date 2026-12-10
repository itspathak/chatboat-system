'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthCard } from '@/components/layout/auth-card';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const user = await login({ email, password });
      toast.success(`Welcome back, ${user.name}`);
      const isAdmin = user.role === 'SUPER_ADMIN';
      const home = isAdmin ? '/admin' : '/dashboard';
      const requested = new URLSearchParams(window.location.search).get('next');
      const safeNext = requested && requested.startsWith('/') && !requested.startsWith('//') ? requested : null;
      let destination = safeNext ?? home;
      if (!isAdmin && (destination === '/admin' || destination.startsWith('/admin/'))) destination = '/dashboard';
      if (isAdmin && (destination === '/dashboard' || destination.startsWith('/dashboard/'))) destination = '/admin';
      router.push(destination);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard
      title="Sign in"
      subtitle="Access your chatbots, knowledge and conversations."
      footer={<span>New here? <Link href="/register" className="font-medium text-brand-600 hover:underline dark:text-brand-300">Create an account</Link></span>}
    >
      <form onSubmit={submit} className="space-y-4">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <Input label="Work email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" />
        <Input label="Password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" />
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-300">Forgot password?</Link>
        </div>
        <Button type="submit" className="w-full" loading={busy}>Sign in</Button>
      </form>
    </AuthCard>
  );
}
