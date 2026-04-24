import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { GameSubject } from '../entities/game.entity';

export class FindGamesQueryDto {
  @IsOptional()
  @IsEnum(GameSubject)
  subject?: GameSubject;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  grade?: number;
}
