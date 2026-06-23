import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsageRecord } from './usage-record.entity';
import { BudgetSettings } from './budget.entity';
import { UsageService } from './usage.service';

@Module({
  imports: [TypeOrmModule.forFeature([UsageRecord, BudgetSettings])],
  providers: [UsageService],
  exports: [UsageService],
})
export class UsageModule {}
