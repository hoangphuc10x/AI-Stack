import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ChatMessage,
  GenerateOptions,
  GenerateResult,
  ModelProvider,
} from './provider.types';

// Gemini via Google's REST API (generativelanguage).
@Injectable()
export class GeminiProvider implements ModelProvider {
  readonly id = 'gemini';
  private readonly apiKey?: string;

  constructor(config: ConfigService) {
    this.apiKey = config.get<string>('GEMINI_API_KEY');
  }

  async generate(
    apiModel: string,
    messages: ChatMessage[],
    opts: GenerateOptions,
  ): Promise<GenerateResult> {
    if (!this.apiKey) {
      throw new Error('GEMINI_API_KEY not configured for the Gemini model.');
    }
    // Gemini: separate system prompt; user/assistant -> role user/model.
    const systemText = messages
      .filter((m) => m.role === 'system')
      .map((m) => m.content)
      .join('\n\n');
    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const url =
      `https://generativelanguage.googleapis.com/v1beta/models/` +
      `${apiModel}:generateContent?key=${this.apiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        contents,
        systemInstruction: systemText
          ? { parts: [{ text: systemText }] }
          : undefined,
        generationConfig: {
          maxOutputTokens: opts.maxTokens ?? 1024,
          temperature: opts.temperature ?? 0.7,
        },
      }),
    });
    if (!res.ok) {
      throw new Error(`Gemini error: ${await res.text()}`);
    }
    const out = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
      };
    };
    const text =
      out.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('') ?? '';
    return {
      text,
      promptTokens: out.usageMetadata?.promptTokenCount ?? 0,
      completionTokens: out.usageMetadata?.candidatesTokenCount ?? 0,
    };
  }
}
