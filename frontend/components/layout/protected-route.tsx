'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { Spinner } from '@/components/ui/spinner';

export function ProtectedRoute({ children, admin = false, customerOnly = false }: { children: ReactNode; admin?: boolean; customerOnly?: boolean }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (admin && user.role !== 'SUPER_ADMIN') {
      router.replace('/dashboard');
      return;
    }
    if (customerOnly && user.role === 'SUPER_ADMIN') router.replace('/admin');
  }, [user, loading, admin, customerOnly, router, pathname]);

  if (loading || !user || (admin && user.role !== 'SUPER_ADMIN') || (customerOnly && user.role === 'SUPER_ADMIN')) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner label="Checking your session…" />
      </div>
    );
  }

  return <>{children}</>;
}
