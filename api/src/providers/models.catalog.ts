// Model catalog + pricing table (USD / 1 million tokens).
// Cloud pricing may change by provider; this is the single place to adjust it.

export type ProviderId = 'local' | 'anthropic' | 'openai' | 'gemini';

export interface ModelDef {
  /** Unique key used in the frontend and stored in the DB. */
  key: string;
  /** Display name. */
  label: string;
  provider: ProviderId;
  /** Model ID sent to the provider API. */
  apiModel: string;
  /** Input price USD / 1M tokens. */
  inputPer1M: number;
  /** Output price USD / 1M tokens. */
  outputPer1M: number;
  /** Environment variable holding the API key (cloud). Not needed for local. */
  envKey?: string;
}

// Note: Claude pricing is taken from the official documentation (Opus 4.8 = $5/$25, Haiku 4.5 = $1/$5).
// GPT/Gemini pricing is a commonly referenced estimate — adjust it if the provider changes its pricing.
export const MODELS: ModelDef[] = [
  {
    key: 'qwen-local',
    label: 'Qwen3-4B (local)',
    provider: 'local',
    apiModel: 'local',
    // Simulated price (electricity/compute cost) so the token counter still runs when using local.
    // Set to 0 if you want to treat local as completely free.
    inputPer1M: 100,
    outputPer1M: 200,
  },
  {
    key: 'claude-opus-4-8',
    label: 'Claude Opus 4.8',
    provider: 'anthropic',
    apiModel: 'claude-opus-4-8',
    inputPer1M: 5,
    outputPer1M: 25,
    envKey: 'ANTHROPIC_API_KEY',
  },
  {
    key: 'claude-haiku-4-5',
    label: 'Claude Haiku 4.5',
    provider: 'anthropic',
    apiModel: 'claude-haiku-4-5',
    inputPer1M: 1,
    outputPer1M: 5,
    envKey: 'ANTHROPIC_API_KEY',
  },
  {
    key: 'gpt-4o',
    label: 'GPT-4o',
    provider: 'openai',
    apiModel: 'gpt-4o',
    inputPer1M: 2.5,
    outputPer1M: 10,
    envKey: 'OPENAI_API_KEY',
  },
  {
    key: 'gpt-4o-mini',
    label: 'GPT-4o mini',
    provider: 'openai',
    apiModel: 'gpt-4o-mini',
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    envKey: 'OPENAI_API_KEY',
  },
  {
    key: 'gemini-2.0-flash',
    label: 'Gemini 2.0 Flash',
    provider: 'gemini',
    apiModel: 'gemini-2.0-flash',
    inputPer1M: 0.1,
    outputPer1M: 0.4,
    envKey: 'GEMINI_API_KEY',
  },
  {
    key: 'gemini-1.5-pro',
    label: 'Gemini 1.5 Pro',
    provider: 'gemini',
    apiModel: 'gemini-1.5-pro',
    inputPer1M: 1.25,
    outputPer1M: 5,
    envKey: 'GEMINI_API_KEY',
  },
];

export const DEFAULT_MODEL_KEY = 'qwen-local';

export function getModel(key: string): ModelDef | undefined {
  return MODELS.find((m) => m.key === key);
}

/** Cost (USD) for a single call based on the token count. */
export function computeCost(
  model: ModelDef,
  promptTokens: number,
  completionTokens: number,
): number {
  return (
    (promptTokens / 1_000_000) * model.inputPer1M +
    (completionTokens / 1_000_000) * model.outputPer1M
  );
}
