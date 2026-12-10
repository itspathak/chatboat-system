import { env } from '../../config/env';
import { GeminiProvider } from './gemini.provider';
import { LocalProvider } from './local.provider';
import { OpenAiProvider } from './openai.provider';
import type { AiProvider } from './provider.interface';

let provider: AiProvider | null = null;

export function getAiProvider(): AiProvider {
  if (!provider) {
    if (env.aiProvider === 'openai') provider = new OpenAiProvider();
    else if (env.aiProvider === 'gemini') provider = new GeminiProvider();
    else if (env.aiProvider === 'local') provider = new LocalProvider();
    else throw new Error(`Unsupported AI provider: ${env.aiProvider}`);
  }
  return provider;
}

/** Intended for tests only; never call from production code paths. */
export function setAiProviderForTests(testProvider: AiProvider | null): void {
  provider = testProvider;
}
