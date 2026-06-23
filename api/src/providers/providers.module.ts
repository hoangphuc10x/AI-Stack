import { Module } from '@nestjs/common';
import { LocalProvider } from './local.provider';
import { AnthropicProvider } from './anthropic.provider';
import { OpenAiProvider } from './openai.provider';
import { GeminiProvider } from './gemini.provider';
import { ProvidersService } from './providers.service';

@Module({
  providers: [
    LocalProvider,
    AnthropicProvider,
    OpenAiProvider,
    GeminiProvider,
    ProvidersService,
  ],
  exports: [ProvidersService],
})
export class ProvidersModule {}
