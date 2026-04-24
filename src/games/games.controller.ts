import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Express, Request } from 'express';
import { JwtAuthGuard } from 'src/common/jwt-auth.guard';
import { Role } from 'src/common/role.decorator';
import { RolesGuard } from 'src/common/roles.guard';
import { UserRole } from 'src/users/entities/user.entity';
import { CreateGameDto } from './dto/create-game.dto';
import { FindGamesQueryDto } from './dto/find-games-query.dto';
import { GamesService } from './games.service';

@Controller('games')
@UseGuards(JwtAuthGuard, RolesGuard)
export class GamesController {
  constructor(private readonly gamesService: GamesService) {}

  @Post()
  @Role(UserRole.ADMIN)
  async create(@Body() createGameDto: CreateGameDto) {
    const game = await this.gamesService.create(createGameDto);
    return { data: game };
  }

  @Get()
  async findAll(@Query() query: FindGamesQueryDto) {
    const games = await this.gamesService.findAll(query);
    return {
      data: games,
      count: games.length,
    };
  }

  @Get(':id/play')
  async play(@Param('id') id: string) {
    const playData = await this.gamesService.getPlayData(id);
    return { data: playData };
  }

  @Post(':gameId/storyline/upload')
  @Role(UserRole.ADMIN)
  @UseInterceptors(FileInterceptor('file'))
  async uploadStoryline(
    @Param('gameId') gameId: string,
    @UploadedFile() file: Express.Multer.File,
    @Req()
    req: Request & {
      user?: { id?: string; _id?: string | { toString(): string } };
    },
  ) {
    const userId =
      req.user?.id || (req.user?._id ? req.user._id.toString() : undefined);

    if (!userId) {
      throw new BadRequestException('Authenticated user id is missing');
    }

    const result = await this.gamesService.uploadStorylineZip(
      gameId,
      file,
      userId,
    );

    return { data: result };
  }
}
