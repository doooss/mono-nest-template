import { aiModuleOptions, configuredProviders } from './ai.config';

const env = {
  AI_DEFAULT_PROVIDER: 'openai' as const,
  ANTHROPIC_API_KEY: 'a',
  OPENAI_API_KEY: 'o',
  GOOGLE_GENERATIVE_AI_API_KEY: undefined,
  AI_ANTHROPIC_MODEL: 'claude-opus-5-5',
  AI_ANTHROPIC_FAST_MODEL: 'claude-haiku-5-5',
  AI_OPENAI_MODEL: 'gpt-5.5',
  AI_GEMINI_MODEL: 'gemini-pro-latest',
};

describe('ai config', () => {
  it('routes default to the chosen provider and falls back only to providers with a key', () => {
    expect(configuredProviders(env)).toEqual(['anthropic', 'openai']);
    const { models } = aiModuleOptions(env);
    expect(models?.default).toMatchObject({ fallback: ['anthropic'] });
    expect(models?.default).toMatchObject({
      model: expect.objectContaining({ modelId: 'gpt-5.5' }),
    });
  });
});
