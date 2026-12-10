import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { ServiceUnavailableError } from '../../utils/errors';
import { localEmbedding } from './local.provider';
import type { AiProvider, ChatOptions, ChatResult } from './provider.interface';

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number; totalTokenCount?: number };
  modelVersion?: string;
}

export class GeminiProvider implements AiProvider {
  readonly name = 'gemini';

  async chat(options: ChatOptions): Promise<ChatResult> {
    if (!env.geminiApiKey) throw new ServiceUnavailableError('Gemini API key is missing from the backend configuration');
    const model = /^gemini-[\w.-]+$/.test(options.model) ? options.model : env.geminiChatModel;
    const systemText = options.messages.filter(({ role }) => role === 'system').map(({ content }) => content).join('\n\n');
    const contents = options.messages.filter(({ role }) => role !== 'system').map(({ role, content }) => ({
      role: role === 'assistant' ? 'model' : 'user',
      parts: [{ text: content }],
    }));
    let response: Response | undefined;
    for (let attempt = 0; attempt <= env.aiMaxRetries; attempt += 1) {
      response = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.geminiApiKey },
          body: JSON.stringify({
            systemInstruction: systemText ? { parts: [{ text: systemText }] } : undefined,
            contents,
            generationConfig: { temperature: options.temperature ?? 0.3, maxOutputTokens: options.maxTokens ?? 800 },
          }),
          signal: AbortSignal.timeout(env.aiTimeoutMs),
        },
      ).catch(() => undefined);
      if (response && response.status < 500) break;
    }
    if (!response?.ok) {
      logger.warn({ status: response?.status, model }, 'Gemini request failed');
      throw new ServiceUnavailableError('Gemini is temporarily unavailable');
    }
    const result = await response.json() as GeminiResponse;
    const content = result.candidates?.[0]?.content?.parts
      ?.filter((part) => !part.thought).map((part) => part.text ?? '').join('').trim();
    if (!content) throw new ServiceUnavailableError('Gemini did not return a reply');
    const promptTokens = result.usageMetadata?.promptTokenCount ?? 0;
    const completionTokens = (result.usageMetadata?.candidatesTokenCount ?? 0) + (result.usageMetadata?.thoughtsTokenCount ?? 0);
    return {
      content,
      usage: { promptTokens, completionTokens, totalTokens: result.usageMetadata?.totalTokenCount ?? promptTokens + completionTokens },
      model: result.modelVersion ?? model,
    };
  }

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map(localEmbedding);
  }
}

