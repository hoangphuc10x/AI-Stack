import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ChatService } from './chat.service';
import { ChatDto } from './dto/chat.dto';

@Controller()
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('health')
  health() {
    return { status: 'ok', service: 'api' };
  }

  @Post('chat')
  chat(@Body() dto: ChatDto) {
    return this.chatService.chat(dto);
  }

  // List of conversations saved in MySQL.
  @Get('conversations')
  list() {
    return this.chatService.listConversations();
  }

  // A single conversation including all its messages.
  @Get('conversations/:id')
  get(@Param('id') id: string) {
    return this.chatService.getConversation(id);
  }
}
