import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Message } from './message.entity';

// A conversation = a sequence of messages. Stored in the `conversations` table.
@Entity('conversations')
export class Conversation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Summary title (taken from the user's first message).
  @Column({ length: 255, default: 'New conversation' })
  title: string;

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany(() => Message, (m) => m.conversation)
  messages: Message[];
}
