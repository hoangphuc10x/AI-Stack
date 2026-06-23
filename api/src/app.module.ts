import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatModule } from './chat/chat.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { Conversation } from './chat/entities/conversation.entity';
import { Message } from './chat/entities/message.entity';
import { UsageRecord } from './usage/usage-record.entity';
import { BudgetSettings } from './usage/budget.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Connect to MySQL. synchronize=true auto-creates tables from entities (convenient for dev).
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'mysql',
        host: config.get<string>('DB_HOST', 'localhost'),
        port: parseInt(config.get<string>('DB_PORT', '3306'), 10),
        username: config.get<string>('DB_USER', 'chat'),
        password: config.get<string>('DB_PASSWORD', 'chatpass'),
        database: config.get<string>('DB_DATABASE', 'chat'),
        entities: [Conversation, Message, UsageRecord, BudgetSettings],
        synchronize: true,
        // Retry when the DB is not yet ready at container startup.
        retryAttempts: 20,
        retryDelay: 3000,
      }),
    }),
    ChatModule,
    DashboardModule,
  ],
})
export class AppModule {}
