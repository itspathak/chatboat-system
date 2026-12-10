import type { ReactNode } from 'react';
import { ProtectedRoute } from '@/components/layout/protected-route';
import { AdminShell } from '@/components/layout/admin-shell';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute admin>
      <AdminShell>{children}</AdminShell>
    </ProtectedRoute>
  );
}
