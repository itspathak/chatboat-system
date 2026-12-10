'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { RefreshCw, Save } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { api, errorMessage } from '@/lib/api';
import type { Chatbot } from '@/types';

export function GeneralPanel({ chatbot, onSaved }: { chatbot: Chatbot; onSaved: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: chatbot.name,
    welcomeMessage: chatbot.welcomeMessage,
    systemPromptOverride: chatbot.systemPromptOverride ?? '',
    customInstructions: chatbot.customInstructions ?? '',
    status: chatbot.status,
    model: chatbot.aiConfig?.model ?? '',
    temperature: String(chatbot.aiConfig?.temperature ?? ''),
    maxTokens: String(chatbot.aiConfig?.maxTokens ?? ''),
  });

  useEffect(() => {
    setForm({
      name: chatbot.name,
      welcomeMessage: chatbot.welcomeMessage,
      systemPromptOverride: chatbot.systemPromptOverride ?? '',
      customInstructions: chatbot.customInstructions ?? '',
      status: chatbot.status,
      model: chatbot.aiConfig?.model ?? '',
      temperature: String(chatbot.aiConfig?.temperature ?? ''),
      maxTokens: String(chatbot.aiConfig?.maxTokens ?? ''),
    });
  }, [chatbot]);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.put(`/chatbots/${chatbot.id}`, {
        name: form.name,
        welcomeMessage: form.welcomeMessage,
        systemPromptOverride: form.systemPromptOverride.trim() ? form.systemPromptOverride : null,
        customInstructions: form.customInstructions.trim() ? form.customInstructions : null,
        status: form.status,
        aiConfig: {
          ...(form.model.trim() ? { model: form.model.trim() } : {}),
          ...(form.temperature !== '' ? { temperature: Number(form.temperature) } : {}),
          ...(form.maxTokens !== '' ? { maxTokens: Number(form.maxTokens) } : {}),
        },
      });
      toast.success('General settings saved');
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
        <CardTitle>General configuration</CardTitle>
        <CardDescription>Identity, prompt overrides and AI model settings for this chatbot.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <form
          id="general-form"
          className="space-y-5"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void save();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Name" required minLength={2} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            <Select label="Status" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as Chatbot['status'] })}>
              <option value="DRAFT">Draft</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </Select>
          </div>
          <Textarea label="Welcome message" rows={2} value={form.welcomeMessage} onChange={(event) => setForm({ ...form, welcomeMessage: event.target.value })} />
          <Textarea label="System prompt override" rows={5} value={form.systemPromptOverride} onChange={(event) => setForm({ ...form, systemPromptOverride: event.target.value })} hint="Leave empty to use the product default prompt." />
          <Textarea label="Custom instructions" rows={4} value={form.customInstructions} onChange={(event) => setForm({ ...form, customInstructions: event.target.value })} />
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Model" value={form.model} onChange={(event) => setForm({ ...form, model: event.target.value })} placeholder="gpt-4o-mini" />
            <Input label="Temperature" type="number" min={0} max={2} step={0.1} value={form.temperature} onChange={(event) => setForm({ ...form, temperature: event.target.value })} />
            <Input label="Max tokens" type="number" min={1} max={8000} value={form.maxTokens} onChange={(event) => setForm({ ...form, maxTokens: event.target.value })} />
          </div>
        </form>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void save()} loading={busy} icon={<Save className="h-4 w-4" />}>Save changes</Button>
          <Button variant="ghost" onClick={onSaved} icon={<RefreshCw className="h-4 w-4" />}>Reload from server</Button>
        </div>
      </CardContent>
    </Card>
  );
}
