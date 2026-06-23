import { HttpException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChatDto } from './dto/chat.dto';
import { Conversation } from './entities/conversation.entity';
import { Message } from './entities/message.entity';
import { ProvidersService } from '../providers/providers.service';
import { UsageService } from '../usage/usage.service';
import { computeCost, DEFAULT_MODEL_KEY } from '../providers/models.catalog';
import { estimateTokens } from '../providers/local.provider';
import { ChatMessage } from '../providers/provider.types';

// Persona: virtual assistant for VinFast electric vehicles.
const VINFAST_SYSTEM = `You are VinFast's virtual assistant — the Vietnamese electric vehicle brand.
Your task: advise on VinFast's electric vehicle lineup (VF 3, VF 5, VF 6, VF 7, VF 8, VF 9),
features, driving range, battery charging, warranty, deposits, and test drives.
Respond concisely, friendly, and accurately in English. If you are unsure, suggest that the
customer contact a VinFast showroom or hotline instead of making up information.`;

export interface ChatResult {
  text: string;
  model: string;
  conversationId: string;
  usage: { promptTokens: number; completionTokens: number; costUsd: number };
  // Information about when the budget intervened.
  switchedFrom?: string;
}

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(Conversation)
    private readonly conversations: Repository<Conversation>,
    @InjectRepository(Message)
    private readonly messages: Repository<Message>,
    private readonly providers: ProvidersService,
    private readonly usage: UsageService,
  ) {}

  async chat(dto: ChatDto): Promise<ChatResult> {
    const conversation = await this.resolveConversation(dto);
    const requested = dto.model ?? DEFAULT_MODEL_KEY;

    // --- Enforce budget policy ---
    const budget = await this.usage.getBudget();
    const spend = await this.usage.todaySpend();
    const overBudget = spend >= Number(budget.dailyLimitUsd);
    let effectiveModel = requested;
    let switchedFrom: string | undefined;

    if (overBudget) {
      if (budget.action === 'lock') {
        throw new HttpException(
          `The daily budget has been reached ($${Number(budget.dailyLimitUsd).toFixed(2)}). ` +
            `Chat is temporarily locked. Please increase the budget in the dashboard.`,
          403,
        );
      }
      // action = 'switch': force the fallback model (if different from the requested model).
      if (requested !== budget.fallbackModelKey) {
        effectiveModel = budget.fallbackModelKey;
        switchedFrom = requested;
      }
    }

    // Save the user message.
    const lastUser = dto.messages[dto.messages.length - 1];
    if (lastUser?.role === 'user') {
      await this.messages.save(
        this.messages.create({
          role: 'user',
          content: lastUser.content,
          conversation,
        }),
      );
    }

    // Ensure the VinFast system prompt is at the beginning.
    const messages: ChatMessage[] = dto.messages.some((m) => m.role === 'system')
      ? dto.messages
      : [{ role: 'system', content: VINFAST_SYSTEM }, ...dto.messages];

    // Call the model through the corresponding provider.
    let result;
    try {
      result = await this.providers.dispatch(effectiveModel, messages, {
        maxTokens: dto.maxNewTokens,
        temperature: dto.temperature,
      });
    } catch (e) {
      throw new HttpException(String((e as Error).message), 502);
    }

    // PER-REQUEST cost: only count the new user message + the response,
    // do NOT recount the entire history (the frontend sends the history only to preserve context).
    // This way the daily cost = the cumulative sum of each request's cost, and does not balloon with
    // the conversation length.
    const turnPromptTokens =
      lastUser?.role === 'user'
        ? estimateTokens([{ role: 'user', content: lastUser.content }])
        : 0;
    const turnCompletionTokens = result.completionTokens;
    const turnCost = computeCost(
      result.model,
      turnPromptTokens,
      turnCompletionTokens,
    );

    // Record the cost of this request.
    await this.usage.record({
      modelKey: result.model.key,
      provider: result.model.provider,
      promptTokens: turnPromptTokens,
      completionTokens: turnCompletionTokens,
      costUsd: turnCost,
      conversationId: conversation.id,
    });

    // Save the response.
    await this.messages.save(
      this.messages.create({
        role: 'assistant',
        content: result.text,
        model: result.model.key,
        conversation,
      }),
    );

    return {
      text: result.text,
      model: result.model.key,
      conversationId: conversation.id,
      usage: {
        promptTokens: turnPromptTokens,
        completionTokens: turnCompletionTokens,
        costUsd: turnCost,
      },
      switchedFrom,
    };
  }

  listConversations() {
    return this.conversations.find({ order: { createdAt: 'DESC' } });
  }

  async getConversation(id: string) {
    const conversation = await this.conversations.findOne({
      where: { id },
      relations: { messages: true },
      order: { messages: { createdAt: 'ASC' } },
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }
    return conversation;
  }

  private async resolveConversation(dto: ChatDto): Promise<Conversation> {
    if (dto.conversationId) {
      const existing = await this.conversations.findOne({
        where: { id: dto.conversationId },
      });
      if (existing) return existing;
    }
    const firstUser = dto.messages.find((m) => m.role === 'user');
    const title = (firstUser?.content ?? 'New conversation')
      .slice(0, 60)
      .trim();
    return this.conversations.save(this.conversations.create({ title }));
  }
}
