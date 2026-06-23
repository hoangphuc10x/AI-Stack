import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LocalProvider } from './local.provider';
import { AnthropicProvider } from './anthropic.provider';
import { OpenAiProvider } from './openai.provider';
import { GeminiProvider } from './gemini.provider';
import {
  ChatMessage,
  GenerateOptions,
  ModelProvider,
} from './provider.types';
import {
  computeCost,
  getModel,
  MODELS,
  ModelDef,
  ProviderId,
} from './models.catalog';

export interface DispatchResult {
  text: string;
  promptTokens: number;
  completionTokens: number;
  costUsd: number;
  model: ModelDef;
  /** true = generated with local Qwen but billed at the cloud model's pricing (no key configured). */
  simulated: boolean;
}

@Injectable()
export class ProvidersService {
  private readonly registry: Record<ProviderId, ModelProvider>;

  constructor(
    private readonly config: ConfigService,
    private readonly local: LocalProvider,
    anthropic: AnthropicProvider,
    openai: OpenAiProvider,
    gemini: GeminiProvider,
  ) {
    this.registry = { local, anthropic, openai, gemini };
  }

  /** Whether the API key for this model is configured (local is always treated as configured). */
  private hasKey(model: ModelDef): boolean {
    if (model.provider === 'local') return true;
    return !!model.envKey && !!this.config.get<string>(model.envKey);
  }

  /**
   * Model catalog. Every model is SELECTABLE (available) so the budget can be tested;
   * `configured` indicates whether the model calls the real API or is running a simulation via local.
   */
  listModels() {
    return MODELS.map((m) => ({
      key: m.key,
      label: m.label,
      provider: m.provider,
      inputPer1M: m.inputPer1M,
      outputPer1M: m.outputPer1M,
      available: true,
      configured: this.hasKey(m),
    }));
  }

  async dispatch(
    modelKey: string,
    messages: ChatMessage[],
    opts: GenerateOptions = {},
  ): Promise<DispatchResult> {
    const model = getModel(modelKey);
    if (!model) {
      throw new Error(`Model "${modelKey}" not found.`);
    }

    // No key for the cloud model -> simulation: generate with local, bill at that model's pricing.
    const simulated = !this.hasKey(model);
    const provider = simulated ? this.local : this.registry[model.provider];
    const apiModel = simulated ? 'local' : model.apiModel;

    const result = await provider.generate(apiModel, messages, opts);
    const costUsd = computeCost(
      model,
      result.promptTokens,
      result.completionTokens,
    );
    return { ...result, costUsd, model, simulated };
  }
}
