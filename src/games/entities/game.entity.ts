import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export enum GameSubject {
  ENGLISH = 'english',
  MATH = 'math',
}

export enum GameType {
  EXTERNAL = 'external',
  INTERNAL = 'internal',
}

export enum GameDifficulty {
  EASY = 'easy',
  MEDIUM = 'medium',
  HARD = 'hard',
}

export type GameDocument = HydratedDocument<Game>;

@Schema({
  collection: 'games',
  timestamps: {
    createdAt: true,
    updatedAt: false,
  },
})
export class Game {
  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ required: true, trim: true })
  description!: string;

  @Prop({ required: true, enum: GameSubject })
  subject!: GameSubject;

  @Prop({ required: true, min: 1 })
  grade!: number;

  @Prop({ required: true, enum: GameType })
  type!: GameType;

  @Prop({ trim: true })
  url?: string;

  @Prop()
  contentPath?: string;

  @Prop()
  zipFileName?: string;

  @Prop()
  uploadedAt?: Date;

  @Prop({ required: true, enum: GameDifficulty })
  difficulty!: GameDifficulty;

  @Prop()
  createdAt!: Date;
}

export const GameSchema = SchemaFactory.createForClass(Game);

GameSchema.index({ title: 1 }, { unique: true });
GameSchema.index({ url: 1 }, { unique: true, sparse: true });
