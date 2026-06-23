export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface GenerateOptions {
  maxTokens?: number;
  temperature?: number;
}

export interface GenerateResult {
  text: string;
  promptTokens: number;
  completionTokens: number;
}

/** A model provider. Each adapter implements generate(). */
export interface ModelProvider {
  /** Provider ID: 'local' | 'anthropic' | 'openai' | 'gemini'. */
  readonly id: string;
  generate(
    apiModel: string,
    messages: ChatMessage[],
    opts: GenerateOptions,
  ): Promise<GenerateResult>;
}
