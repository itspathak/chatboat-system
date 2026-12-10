import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { ServiceUnavailableError } from '../../utils/errors';
import type { AiProvider, ChatOptions, ChatResult } from './provider.interface';

const API_BASE = 'https://api.openai.com/v1';

async function request(path: string, body: unknown): Promise<unknown> {
  if (!env.openaiApiKey) {
    throw new ServiceUnavailableError('AI provider is not configured. Set OPENAI_API_KEY on the backend.');
  }
  let lastError: Error | undefined;
  for (let attempt = 0; attempt <= env.aiMaxRetries; attempt += 1) {
    try {
      const response = await fetch(`${API_BASE}${path}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.openaiApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(env.aiTimeoutMs),
      });
      if (response.ok) return response.json();
      const text = await response.text();
      const error = new Error(`AI provider returned ${response.status}: ${text.slice(0, 500)}`);
      if (response.status < 500 && response.status !== 429) {
        error.message = text.includes('insufficient_quota')
          ? 'AI provider quota exhausted'
          : `AI provider request rejected: ${text.slice(0, 300)}`;
        throw error;
      }
      lastError = error;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (lastError.message.includes('request rejected') || lastError.message.includes('quota')) throw lastError;
    }
    if (attempt < env.aiMaxRetries) {
      await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
    }
  }
  logger.error({ err: lastError }, 'AI provider request failed');
  throw new ServiceUnavailableError('AI provider is temporarily unavailable');
}

export class OpenAiProvider implements AiProvider {
  readonly name = 'openai';

  async chat(options: ChatOptions): Promise<ChatResult> {
    const result = (await request('/chat/completions', {
      model: options.model,
      messages: options.messages,
      temperature: options.temperature ?? 0.3,
      max_tokens: options.maxTokens ?? 800,
    })) as {
      choices?: { message?: { content?: string } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
      model?: string;
    };
    const promptTokens = result.usage?.prompt_tokens ?? 0;
    const completionTokens = result.usage?.completion_tokens ?? 0;
    return {
      content: result.choices?.[0]?.message?.content ?? '',
      usage: {
        promptTokens,
        completionTokens,
        totalTokens: result.usage?.total_tokens ?? promptTokens + completionTokens,
      },
      model: result.model ?? options.model,
    };
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const result = (await request('/embeddings', {
      model: env.openaiEmbeddingModel,
      input: texts,
    })) as { data?: { index: number; embedding: number[] }[] };
    const sorted = [...(result.data ?? [])].sort((a, b) => a.index - b.index);
    return sorted.map((item) => item.embedding);
  }
}
