import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Conversation } from './conversation.entity';

export type MessageRole = 'system' | 'user' | 'assistant';

// A message belonging to a conversation. Stored in the `messages` table.
@Entity('messages')
export class Message {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 16 })
  role: MessageRole;

  @Column({ type: 'text' })
  content: string;

  // The model that generated the message (assistant only). null for user messages.
  @Column({ type: 'varchar', length: 64, nullable: true })
  model: string | null;

  @CreateDateColumn()
  createdAt: Date;

  // Foreign key to the conversation; deleting the conversation also deletes its messages.
  @Index()
  @ManyToOne(() => Conversation, (c) => c.messages, { onDelete: 'CASCADE' })
  conversation: Conversation;
}
