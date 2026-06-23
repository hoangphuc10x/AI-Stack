import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

// A usage record for each model call. The source for the cost dashboard.
@Entity('usage_records')
export class UsageRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 64 })
  modelKey: string;

  @Column({ length: 32 })
  provider: string;

  @Column({ type: 'int', default: 0 })
  promptTokens: number;

  @Column({ type: 'int', default: 0 })
  completionTokens: number;

  // Cost in USD. DECIMAL for accurate accumulation.
  @Column({ type: 'decimal', precision: 12, scale: 6, default: 0 })
  costUsd: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  conversationId: string | null;

  @Index()
  @CreateDateColumn()
  createdAt: Date;
}
