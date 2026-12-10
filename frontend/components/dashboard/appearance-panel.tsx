'use client';

import { useEffect, useState } from 'react';
import { Palette, Save } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { api, errorMessage } from '@/lib/api';
import type { Appearance, Chatbot } from '@/types';

export function AppearancePanel({ chatbot, onSaved }: { chatbot: Chatbot; onSaved: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    chatbotName: chatbot.appearance?.chatbotName ?? chatbot.name,
    welcomeMessage: chatbot.appearance?.welcomeMessage ?? chatbot.welcomeMessage,
    primaryColor: chatbot.appearance?.primaryColor ?? '#4f46e5',
    position: chatbot.appearance?.position ?? 'bottom-right',
    buttonText: chatbot.appearance?.buttonText ?? 'Chat with us',
    headerText: chatbot.appearance?.headerText ?? chatbot.name,
    icon: chatbot.appearance?.icon ?? 'MessageCircle',
    avatar: chatbot.appearance?.avatar ?? '',
    fontFamily: chatbot.appearance?.fontFamily ?? 'inherit',
    initialSuggestions: (chatbot.appearance?.initialSuggestions ?? []).join('\n'),
  });

  useEffect(() => {
    setForm({
      chatbotName: chatbot.appearance?.chatbotName ?? chatbot.name,
      welcomeMessage: chatbot.appearance?.welcomeMessage ?? chatbot.welcomeMessage,
      primaryColor: chatbot.appearance?.primaryColor ?? '#4f46e5',
      position: chatbot.appearance?.position ?? 'bottom-right',
      buttonText: chatbot.appearance?.buttonText ?? 'Chat with us',
      headerText: chatbot.appearance?.headerText ?? chatbot.name,
      icon: chatbot.appearance?.icon ?? 'MessageCircle',
      avatar: chatbot.appearance?.avatar ?? '',
      fontFamily: chatbot.appearance?.fontFamily ?? 'inherit',
      initialSuggestions: (chatbot.appearance?.initialSuggestions ?? []).join('\n'),
    });
  }, [chatbot]);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const appearance: Partial<Appearance> = {
        chatbotName: form.chatbotName,
        welcomeMessage: form.welcomeMessage,
        primaryColor: form.primaryColor,
        position: form.position as Appearance['position'],
        buttonText: form.buttonText,
        headerText: form.headerText,
        icon: form.icon,
        avatar: form.avatar,
        fontFamily: form.fontFamily,
        initialSuggestions: form.initialSuggestions.split('\n').map((item) => item.trim()).filter(Boolean),
      };
      await api.put(`/chatbots/${chatbot.id}`, { appearance });
      toast.success('Appearance saved');
      onSaved();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Appearance</CardTitle>
        <CardDescription>Control what visitors see in the embedded widget.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          {error ? <Alert tone="error">{error}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Chatbot name" value={form.chatbotName} onChange={(event) => setForm({ ...form, chatbotName: event.target.value })} />
            <Input label="Header text" value={form.headerText} onChange={(event) => setForm({ ...form, headerText: event.target.value })} />
            <Input label="Button text" value={form.buttonText} onChange={(event) => setForm({ ...form, buttonText: event.target.value })} />
            <Input label="Icon name" value={form.icon} onChange={(event) => setForm({ ...form, icon: event.target.value })} hint="Widget icon identifier" />
            <Input label="Primary color" type="color" value={form.primaryColor} onChange={(event) => setForm({ ...form, primaryColor: event.target.value })} />
            <Select label="Launcher position" value={form.position} onChange={(event) => setForm({ ...form, position: event.target.value as NonNullable<Appearance['position']> })}>
              <option value="bottom-right">Bottom right</option>
              <option value="bottom-left">Bottom left</option>
            </Select>
            <Input label="Font family" value={form.fontFamily} onChange={(event) => setForm({ ...form, fontFamily: event.target.value })} />
            <Input label="Avatar URL" value={form.avatar} onChange={(event) => setForm({ ...form, avatar: event.target.value })} placeholder="https://…" />
          </div>
          <Textarea label="Welcome message" rows={2} value={form.welcomeMessage} onChange={(event) => setForm({ ...form, welcomeMessage: event.target.value })} />
          <Textarea label="Initial suggestions" rows={4} value={form.initialSuggestions} onChange={(event) => setForm({ ...form, initialSuggestions: event.target.value })} hint="One suggestion per line, up to 10." />
          <Button onClick={() => void save()} loading={busy} icon={<Save className="h-4 w-4" />}>Save appearance</Button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
          <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"><Palette className="h-3.5 w-3.5" />Preview</p>
          <div className={`flex ${form.position === 'bottom-left' ? 'justify-start' : 'justify-end'}`}>
            <div className="w-full max-w-xs overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft dark:border-slate-700 dark:bg-slate-900">
              <div className="px-4 py-3 text-sm font-semibold text-white" style={{ backgroundColor: form.primaryColor }}>{form.headerText || 'Chat'}</div>
              <div className="space-y-2 p-4">
                <div className="max-w-[85%] rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200">{form.welcomeMessage}</div>
                {form.initialSuggestions.split('\n').filter(Boolean).slice(0, 3).map((suggestion) => (
                  <div key={suggestion} className="ml-auto w-fit rounded-full border px-3 py-1 text-xs" style={{ borderColor: form.primaryColor, color: form.primaryColor }}>{suggestion.trim()}</div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
