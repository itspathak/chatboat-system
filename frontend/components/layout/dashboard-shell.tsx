'use client';

import type { ReactNode } from 'react';
import { Bot, CreditCard, LayoutDashboard, MessageCircle, MessageSquare, ShieldCheck } from 'lucide-react';
import { AppShell, type ShellNavItem } from './app-shell';

const items: ShellNavItem[] = [
  { href: '/dashboard', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
  { href: '/dashboard/chatbots', label: 'Chatbots', icon: <Bot className="h-4 w-4" /> },
  { href: '/dashboard/chat', label: 'Chat', icon: <MessageCircle className="h-4 w-4" /> },
  { href: '/dashboard/conversations', label: 'Conversations', icon: <MessageSquare className="h-4 w-4" /> },
  { href: '/dashboard/billing', label: 'Billing & plan', icon: <CreditCard className="h-4 w-4" /> },
  { href: '/dashboard/settings', label: 'Account', icon: <ShieldCheck className="h-4 w-4" /> },
];

export function DashboardShell({ children }: { children: ReactNode }) {
  return <AppShell brandLabel="Customer dashboard" homeHref="/dashboard" items={items}>{children}</AppShell>;
}
