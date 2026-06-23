import { Body, Controller, Get, Put, Query } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ProvidersService } from '../providers/providers.service';
import { UsageService } from '../usage/usage.service';
import { UpdateBudgetDto } from './budget.dto';

@Controller()
export class DashboardController {
  constructor(
    private readonly providers: ProvidersService,
    private readonly usage: UsageService,
    private readonly config: ConfigService,
  ) {}

  // Model catalog (with a configured flag = whether it calls the real API or is simulated).
  @Get('models')
  models() {
    return this.providers.listModels();
  }

  // Daily cost overview + budget status.
  @Get('usage/summary')
  summary() {
    return this.usage.summary();
  }

  // Daily cost for the chart.
  @Get('usage/series')
  series(@Query('days') days?: string) {
    return this.usage.series(days ? Number(days) : 7);
  }

  @Get('budget')
  getBudget() {
    return this.usage.getBudget();
  }

  @Put('budget')
  setBudget(@Body() dto: UpdateBudgetDto) {
    return this.usage.setBudget(dto);
  }
}
