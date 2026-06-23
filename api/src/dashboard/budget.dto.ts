import { IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class UpdateBudgetDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  dailyLimitUsd?: number;

  @IsOptional()
  @IsIn(['lock', 'switch'])
  action?: 'lock' | 'switch';

  @IsOptional()
  @IsString()
  fallbackModelKey?: string;
}
