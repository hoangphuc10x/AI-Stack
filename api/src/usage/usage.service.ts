import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { UsageRecord } from './usage-record.entity';
import { BudgetAction, BudgetSettings } from './budget.entity';

export interface UsageSummary {
  todaySpend: number;
  dailyLimit: number;
  remaining: number;
  ratio: number; // 0..1 (>=1 means the budget has been exceeded)
  locked: boolean; // only true when action='lock' and the budget has been exceeded
  action: BudgetAction;
  fallbackModelKey: string;
  byModel: { modelKey: string; provider: string; cost: number; calls: number }[];
}

@Injectable()
export class UsageService {
  constructor(
    @InjectRepository(UsageRecord)
    private readonly usage: Repository<UsageRecord>,
    @InjectRepository(BudgetSettings)
    private readonly budgets: Repository<BudgetSettings>,
  ) {}

  async record(data: {
    modelKey: string;
    provider: string;
    promptTokens: number;
    completionTokens: number;
    costUsd: number;
    conversationId?: string | null;
  }): Promise<void> {
    await this.usage.save(
      this.usage.create({
        modelKey: data.modelKey,
        provider: data.provider,
        promptTokens: data.promptTokens,
        completionTokens: data.completionTokens,
        costUsd: data.costUsd.toFixed(6),
        conversationId: data.conversationId ?? null,
      }),
    );
  }

  /** Total cost (USD) for today (based on server time). */
  async todaySpend(): Promise<number> {
    const start = startOfToday();
    const rows = await this.usage.find({
      where: { createdAt: Between(start, new Date()) },
      select: ['costUsd'],
    });
    return rows.reduce((sum, r) => sum + Number(r.costUsd), 0);
  }

  async getBudget(): Promise<BudgetSettings> {
    let b = await this.budgets.findOne({ where: { id: 1 } });
    if (!b) {
      b = await this.budgets.save(
        this.budgets.create({ id: 1 }),
      );
    }
    return b;
  }

  async setBudget(data: {
    dailyLimitUsd?: number;
    action?: BudgetAction;
    fallbackModelKey?: string;
  }): Promise<BudgetSettings> {
    const b = await this.getBudget();
    if (data.dailyLimitUsd != null) b.dailyLimitUsd = data.dailyLimitUsd.toFixed(2);
    if (data.action) b.action = data.action;
    if (data.fallbackModelKey) b.fallbackModelKey = data.fallbackModelKey;
    return this.budgets.save(b);
  }

  async summary(): Promise<UsageSummary> {
    const budget = await this.getBudget();
    const dailyLimit = Number(budget.dailyLimitUsd);
    const todaySpend = await this.todaySpend();
    const over = todaySpend >= dailyLimit;

    // Break down the cost by model for the day.
    const start = startOfToday();
    const rows = await this.usage.find({
      where: { createdAt: Between(start, new Date()) },
    });
    const map = new Map<
      string,
      { modelKey: string; provider: string; cost: number; calls: number }
    >();
    for (const r of rows) {
      const e = map.get(r.modelKey) ?? {
        modelKey: r.modelKey,
        provider: r.provider,
        cost: 0,
        calls: 0,
      };
      e.cost += Number(r.costUsd);
      e.calls += 1;
      map.set(r.modelKey, e);
    }

    return {
      todaySpend,
      dailyLimit,
      remaining: Math.max(0, dailyLimit - todaySpend),
      ratio: dailyLimit > 0 ? todaySpend / dailyLimit : 0,
      locked: over && budget.action === 'lock',
      action: budget.action,
      fallbackModelKey: budget.fallbackModelKey,
      byModel: [...map.values()].sort((a, b) => b.cost - a.cost),
    };
  }

  /** Total cost per day over the last N days (for the chart). */
  async series(days = 7): Promise<{ date: string; cost: number }[]> {
    const start = startOfToday();
    start.setDate(start.getDate() - (days - 1));
    const rows = await this.usage.find({
      where: { createdAt: Between(start, new Date()) },
    });
    const buckets = new Map<string, number>();
    for (let i = 0; i < days; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      buckets.set(dayKey(d), 0);
    }
    for (const r of rows) {
      const k = dayKey(new Date(r.createdAt));
      if (buckets.has(k)) buckets.set(k, buckets.get(k)! + Number(r.costUsd));
    }
    return [...buckets.entries()].map(([date, cost]) => ({ date, cost }));
  }
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}
