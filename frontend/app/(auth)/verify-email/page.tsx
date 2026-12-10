'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AuthCard } from '@/components/layout/auth-card';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { api, errorMessage } from '@/lib/api';

export default function VerifyEmailPage() {
  const [token, setToken] = useState('');
  const [status, setStatus] = useState<'idle' | 'verifying' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const attempted = useRef(false);

  const verify = async (value: string) => {
    setStatus('verifying');
    setMessage(null);
    try {
      await api.post('/auth/verify-email', { token: value });
      setStatus('success');
    } catch (caught) {
      setMessage(errorMessage(caught));
      setStatus('error');
    }
  };

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('token');
    if (fromUrl && !attempted.current) {
      attempted.current = true;
      setToken(fromUrl);
      void verify(fromUrl);
    }
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void verify(token);
  };

  return (
    <AuthCard
      title="Verify your email"
      subtitle="Confirm the address on your account to complete setup."
      footer={<Link href="/login" className="font-medium text-brand-600 hover:underline dark:text-brand-300">Continue to sign in</Link>}
    >
      {status === 'verifying' ? <Spinner label="Verifying your email…" /> : null}
      {status === 'success' ? <Alert tone="success" title="Email verified">Your email address has been confirmed. You can continue to your dashboard.</Alert> : null}
      {status === 'error' ? <Alert tone="error" title="Verification failed">{message}</Alert> : null}
      {status !== 'verifying' ? (
        <form onSubmit={submit} className="space-y-4">
          {status === 'error' ? <Input label="Verification token" required value={token} onChange={(event) => setToken(event.target.value)} /> : null}
          {status === 'idle' ? <Input label="Verification token" required value={token} onChange={(event) => setToken(event.target.value)} hint="Use the token from the verification link in your email." /> : null}
          {status === 'error' ? <Button type="submit" className="w-full">Try again</Button> : null}
          {status === 'idle' ? <Button type="submit" className="w-full">Verify email</Button> : null}
        </form>
      ) : null}
    </AuthCard>
  );
}
