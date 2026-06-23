import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

export type BudgetAction = 'lock' | 'switch';

// Budget configuration (a single row, id = 1).
@Entity('budget_settings')
export class BudgetSettings {
  @PrimaryColumn({ type: 'int', default: 1 })
  id: number;

  // Maximum budget per day (USD).
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 5 })
  dailyLimitUsd: string;

  // When the budget is exceeded: 'lock' = block, 'switch' = switch to the fallback model.
  @Column({ type: 'varchar', length: 16, default: 'switch' })
  action: BudgetAction;

  // The model used when action = 'switch' (defaults to the free local model).
  @Column({ type: 'varchar', length: 64, default: 'qwen-local' })
  fallbackModelKey: string;

  @UpdateDateColumn()
  updatedAt: Date;
}
