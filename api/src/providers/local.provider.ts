import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ChatMessage,
  GenerateOptions,
  GenerateResult,
  ModelProvider,
} from './provider.types';

// Local model: calls FastAPI (llama.cpp) via MODEL_URL.
@Injectable()
export class LocalProvider implements ModelProvider {
  readonly id = 'local';
  private readonly modelUrl: string;

  constructor(config: ConfigService) {
    this.modelUrl = config.get<string>('MODEL_URL') ?? 'http://localhost:8000';
  }

  async generate(
    _apiModel: string,
    messages: ChatMessage[],
    opts: GenerateOptions,
  ): Promise<GenerateResult> {
    const res = await fetch(`${this.modelUrl}/generate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        messages,
        max_new_tokens: opts.maxTokens ?? 512,
        temperature: opts.temperature ?? 0.7,
      }),
    });
    if (!res.ok) {
      throw new Error(`Local model error: ${await res.text()}`);
    }
    const out = (await res.json()) as {
      text: string;
      prompt_tokens?: number;
      completion_tokens?: number;
    };
    return {
      text: out.text,
      promptTokens: out.prompt_tokens ?? estimateTokens(messages),
      completionTokens: out.completion_tokens ?? estimateTokens([
        { role: 'assistant', content: out.text },
      ]),
    };
  }
}

// Rough estimate when the service does not return token counts (≈4 characters / token).
export function estimateTokens(messages: ChatMessage[]): number {
  const chars = messages.reduce((n, m) => n + m.content.length, 0);
  return Math.ceil(chars / 4);
}
