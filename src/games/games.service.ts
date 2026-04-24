import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as fs from 'fs';
import * as path from 'path';
import * as unzipper from 'unzipper';
import { CreateGameDto } from './dto/create-game.dto';
import { FindGamesQueryDto } from './dto/find-games-query.dto';
import {
  Game,
  GameDifficulty,
  GameDocument,
  GameSubject,
  GameType,
} from './entities/game.entity';

const DEFAULT_GAMES: ReadonlyArray<CreateGameDto> = [
  {
    title: 'Scratch English Game',
    description:
      'Interactive educational game using Scratch to help students learn English basics in a fun way.',
    subject: GameSubject.ENGLISH,
    grade: 3,
    type: GameType.EXTERNAL,
    url: 'https://scratch.mit.edu/projects/785283207/',
    difficulty: GameDifficulty.EASY,
  },
  {
    title: 'Monster Vocabulary Game',
    description:
      'A fun vocabulary game that helps students learn English words interactively.',
    subject: GameSubject.ENGLISH,
    grade: 3,
    type: GameType.EXTERNAL,
    url: 'https://www.gamestolearnenglish.com/monster-vocab/',
    difficulty: GameDifficulty.EASY,
  },
  {
    title: 'Scratch Math Game',
    description:
      'Interactive educational Scratch game that helps students practice math skills in a fun way.',
    subject: GameSubject.MATH,
    grade: 3,
    type: GameType.EXTERNAL,
    url: 'https://scratch.mit.edu/projects/1311732709',
    difficulty: GameDifficulty.EASY,
  },
];

@Injectable()
export class GamesService implements OnModuleInit {
  private readonly logger = new Logger(GamesService.name);

  constructor(
    @InjectModel(Game.name) private readonly gameModel: Model<GameDocument>,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.seedDefaultGames();
    } catch (error) {
      this.logger.error(
        `Failed to seed default games: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  async create(createGameDto: CreateGameDto) {
    const duplicateFilter: { $or: Array<Record<string, unknown>> } = {
      $or: [{ title: createGameDto.title }],
    };

    if (createGameDto.url) {
      duplicateFilter.$or.push({ url: createGameDto.url });
    }

    const exists = await this.gameModel.exists(duplicateFilter);
    if (exists) {
      throw new ConflictException('Game with same title or URL already exists');
    }

    const created = await this.gameModel.create(createGameDto);
    return created.toObject();
  }

  async findAll(query: FindGamesQueryDto) {
    const filter: Record<string, unknown> = {};

    if (query.subject) {
      filter.subject = query.subject;
    }

    if (typeof query.grade === 'number') {
      filter.grade = query.grade;
    }

    return this.gameModel.find(filter).sort({ createdAt: -1 }).lean();
  }

  async getPlayData(gameId: string) {
    const game = await this.gameModel.findById(gameId).lean();
    if (!game) {
      throw new NotFoundException('Game not found');
    }

    const playUrl =
      game.type === GameType.INTERNAL ? game.contentPath || game.url : game.url;

    if (!playUrl) {
      throw new NotFoundException(
        'Playable URL is not available for this game',
      );
    }

    return {
      id: game._id,
      title: game.title,
      description: game.description,
      subject: game.subject,
      grade: game.grade,
      type: game.type,
      difficulty: game.difficulty,
      playUrl,
    };
  }

  async uploadStorylineZip(
    gameId: string,
    file: Express.Multer.File,
    userId: string,
  ) {
    if (!file) {
      throw new BadRequestException('ZIP file is required');
    }

    const isZip =
      file.originalname.toLowerCase().endsWith('.zip') ||
      [
        'application/zip',
        'application/x-zip-compressed',
        'multipart/x-zip',
      ].includes(file.mimetype);

    if (!isZip) {
      throw new BadRequestException('Only ZIP files are allowed');
    }

    const game = await this.gameModel.findById(gameId);
    if (!game) {
      throw new NotFoundException('Game not found');
    }

    if (game.type !== GameType.INTERNAL) {
      throw new BadRequestException(
        'Storyline upload is only allowed for internal games',
      );
    }

    const storylineId = new Types.ObjectId();
    const extractPath = path.join(
      process.cwd(),
      'uploads',
      userId,
      'games',
      gameId,
      storylineId.toString(),
    );

    await fs.promises.mkdir(extractPath, { recursive: true });

    const tempZipPath = path.join(extractPath, file.originalname);
    await fs.promises.writeFile(tempZipPath, file.buffer);

    try {
      await fs
        .createReadStream(tempZipPath)
        .pipe(unzipper.Extract({ path: extractPath }))
        .promise();
    } catch {
      throw new BadRequestException('Invalid ZIP file content');
    } finally {
      if (fs.existsSync(tempZipPath)) {
        await fs.promises.unlink(tempZipPath);
      }
    }

    const contentPath = `/uploads/${userId}/games/${gameId}/${storylineId}/storyline/story.html`;

    game.contentPath = contentPath;
    game.url = contentPath;
    game.zipFileName = file.originalname;
    game.uploadedAt = new Date();

    await game.save();

    return {
      success: true,
      gameId: game._id,
      contentPath,
      zipFileName: game.zipFileName,
      uploadedAt: game.uploadedAt,
    };
  }

  async seedDefaultGames() {
    let inserted = 0;
    let skipped = 0;

    for (const game of DEFAULT_GAMES) {
      const existing = await this.gameModel.exists({
        $or: [{ title: game.title }, { url: game.url }],
      });

      if (existing) {
        skipped += 1;
        continue;
      }

      try {
        await this.gameModel.create(game);
        inserted += 1;
      } catch (error) {
        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 11000
        ) {
          skipped += 1;
          continue;
        }

        throw new InternalServerErrorException(
          `Failed to seed game "${game.title}"`,
        );
      }
    }

    this.logger.log(
      `Game seed completed. inserted=${inserted}, skipped=${skipped}`,
    );

    return { inserted, skipped };
  }
}
