import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUrl,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  GameDifficulty,
  GameSubject,
  GameType,
} from '../entities/game.entity';

export class CreateGameDto {
  @IsNotEmpty()
  @IsString()
  title: string;

  @IsNotEmpty()
  @IsString()
  description: string;

  @IsNotEmpty()
  @IsEnum(GameSubject)
  subject: GameSubject;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  grade: number;

  @IsNotEmpty()
  @IsEnum(GameType)
  type: GameType;

  @ValidateIf((obj: CreateGameDto) => obj.type === GameType.EXTERNAL || !!obj.url)
  @IsNotEmpty()
  @IsUrl()
  url?: string;

  @IsNotEmpty()
  @IsEnum(GameDifficulty)
  difficulty: GameDifficulty;
}
