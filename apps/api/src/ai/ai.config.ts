import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import type { AiModuleOptions } from '@nestjs/ai';

import type { EnvConfig } from '../config/env.validation';

export type AiProvider = EnvConfig['AI_DEFAULT_PROVIDER'];
export const AI_PROVIDERS: readonly AiProvider[] = [
  'anthropic',
  'openai',
  'gemini',
];

type AiEnv = Pick<
  EnvConfig,
  | 'AI_DEFAULT_PROVIDER'
  | 'ANTHROPIC_API_KEY'
  | 'OPENAI_API_KEY'
  | 'GOOGLE_GENERATIVE_AI_API_KEY'
  | 'AI_ANTHROPIC_MODEL'
  | 'AI_ANTHROPIC_FAST_MODEL'
  | 'AI_OPENAI_MODEL'
  | 'AI_GEMINI_MODEL'
>;

export function configuredProviders(env: AiEnv): AiProvider[] {
  const keys: Record<AiProvider, string | undefined> = {
    anthropic: env.ANTHROPIC_API_KEY,
    openai: env.OPENAI_API_KEY,
    gemini: env.GOOGLE_GENERATIVE_AI_API_KEY,
  };
  return AI_PROVIDERS.filter((p) => !!keys[p]);
}

/**
 * 모델 이름 → 호출 시 `model: '<이름>'` (생략 = `default`).
 *   default  = AI_DEFAULT_PROVIDER 의 모델. 실패하면 키가 설정된 다른 프로바이더 순서로 fallback
 *   fast     = Anthropic 경량 모델 (분류 · 추출 · 짧은 응답)
 *   anthropic · openai · gemini = 프로바이더 지정 호출
 */
export function aiModuleOptions(env: AiEnv): AiModuleOptions {
  const anthropic = createAnthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const models = {
    anthropic: anthropic(env.AI_ANTHROPIC_MODEL),
    openai: createOpenAI({ apiKey: env.OPENAI_API_KEY })(env.AI_OPENAI_MODEL),
    gemini: createGoogleGenerativeAI({
      apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY,
    })(env.AI_GEMINI_MODEL),
  };
  const fallback = configuredProviders(env).filter(
    (p) => p !== env.AI_DEFAULT_PROVIDER,
  );
  return {
    models: {
      default: { model: models[env.AI_DEFAULT_PROVIDER], fallback },
      fast: {
        model: anthropic(env.AI_ANTHROPIC_FAST_MODEL),
        fallback: 'default',
      },
      ...models,
    },
    defaults: { timeout: '60s' },
  };
}
