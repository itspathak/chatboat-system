'use client';

import type { ReactNode } from 'react';
import {
  Activity,
  Bot,
  Building2,
  CircleDollarSign,
  Cog,
 LayoutDashboard,
  MessageSquare,
  Package,
  Receipt,
  Settings2,
  ShieldCheck,
  Users,
  Workflow,
} from 'lucide-react';
import { AppShell, type ShellNavItem } from './app-shell';

const items: ShellNavItem[] = [
  { href: '/admin', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
  { href: '/admin/users', label: 'Users', icon: <Users className="h-4 w-4" /> },
  { href: '/admin/businesses', label: 'Businesses', icon: <Building2 className="h-4 w-4" /> },
  { href: '/admin/products', label: 'Products', icon: <Package className="h-4 w-4" /> },
  { href: '/admin/plans', label: 'Plans', icon: <Receipt className="h-4 w-4" /> },
  { href: '/admin/chatbots', label: 'Chatbots', icon: <Bot className="h-4 w-4" /> },
  { href: '/admin/subscriptions', label: 'Subscriptions', icon: <CircleDollarSign className="h-4 w-4" /> },
  { href: '/admin/payments', label: 'Payments', icon: <Receipt className="h-4 w-4" /> },
  { href: '/admin/ai-usage', label: 'AI usage', icon: <Activity className="h-4 w-4" /> },
  { href: '/admin/conversations', label: 'Conversations', icon: <MessageSquare className="h-4 w-4" /> },
  { href: '/admin/jobs', label: 'Jobs', icon: <Workflow className="h-4 w-4" /> },
  { href: '/admin/settings', label: 'Settings', icon: <Settings2 className="h-4 w-4" /> },
];

export function AdminShell({ children }: { children: ReactNode }) {
  return <AppShell brandLabel="Admin console" homeHref="/admin" items={items}>{children}</AppShell>;
}

export const adminIcons = { ShieldCheck, Cog };
