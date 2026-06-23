import { Module } from '@nestjs/common';
import { DashboardController } from './dashboard.controller';
import { ProvidersModule } from '../providers/providers.module';
import { UsageModule } from '../usage/usage.module';

@Module({
  imports: [ProvidersModule, UsageModule],
  controllers: [DashboardController],
})
export class DashboardModule {}
