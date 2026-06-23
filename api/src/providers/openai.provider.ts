import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ChatMessage,
  GenerateOptions,
  GenerateResult,
  ModelProvider,
} from './provider.types';

// GPT via OpenAI's REST API (chat completions).
@Injectable()
export class OpenAiProvider implements ModelProvider {
  readonly id = 'openai';
  private readonly apiKey?: string;

  constructor(config: ConfigService) {
    this.apiKey = config.get<string>('OPENAI_API_KEY');
  }

  async generate(
    apiModel: string,
    messages: ChatMessage[],
    opts: GenerateOptions,
  ): Promise<GenerateResult> {
    if (!this.apiKey) {
      throw new Error('OPENAI_API_KEY not configured for the GPT model.');
    }
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: apiModel,
        messages,
        max_tokens: opts.maxTokens ?? 1024,
        temperature: opts.temperature ?? 0.7,
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI error: ${await res.text()}`);
    }
    const out = (await res.json()) as {
      choices: { message: { content: string } }[];
      usage?: { prompt_tokens: number; completion_tokens: number };
    };
    return {
      text: out.choices[0]?.message?.content ?? '',
      promptTokens: out.usage?.prompt_tokens ?? 0,
      completionTokens: out.usage?.completion_tokens ?? 0,
    };
  }
}
