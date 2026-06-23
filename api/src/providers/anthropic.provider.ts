import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import {
  ChatMessage,
  GenerateOptions,
  GenerateResult,
  ModelProvider,
} from './provider.types';

// Claude via the official @anthropic-ai/sdk SDK.
@Injectable()
export class AnthropicProvider implements ModelProvider {
  readonly id = 'anthropic';
  private readonly client: Anthropic | null;

  constructor(config: ConfigService) {
    const apiKey = config.get<string>('ANTHROPIC_API_KEY');
    this.client = apiKey ? new Anthropic({ apiKey }) : null;
  }

  async generate(
    apiModel: string,
    messages: ChatMessage[],
    opts: GenerateOptions,
  ): Promise<GenerateResult> {
    if (!this.client) {
      throw new Error(
        'ANTHROPIC_API_KEY not configured for the Claude model.',
      );
    }
    // Anthropic separates the system prompt into its own parameter.
    const system = messages
      .filter((m) => m.role === 'system')
      .map((m) => m.content)
      .join('\n\n');
    const turns = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      }));

    const res = await this.client.messages.create({
      model: apiModel,
      max_tokens: opts.maxTokens ?? 1024,
      system: system || undefined,
      messages: turns,
    });

    const text = res.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');

    return {
      text,
      promptTokens: res.usage.input_tokens,
      completionTokens: res.usage.output_tokens,
    };
  }
}
