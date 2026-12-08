import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, Request } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaChampionshipRepository } from '../repositories/prisma-championship.repository';
import { IsString, MinLength, IsOptional, IsDateString, IsEnum, IsInt, Min, Max } from 'class-validator';
import { ChampionshipFormat, ChampionshipStatus } from '@prisma/client';
import { PrismaService } from '../../../infra/prisma/prisma.service';

class CreateChampionshipDto {
  @IsString() @MinLength(2) name!: string;
  @IsString() season!: string;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() endDate?: string;
  @IsOptional() @IsEnum(ChampionshipFormat) format?: ChampionshipFormat;
  @IsOptional() @IsInt() @Min(2) @Max(16) groupCount?: number;
}

class UpdateChampionshipDto {
  @IsOptional() @IsString() @MinLength(2) name?: string;
  @IsOptional() @IsString() season?: string;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() endDate?: string;
  @IsOptional() @IsEnum(ChampionshipStatus) status?: ChampionshipStatus;
  @IsOptional() @IsEnum(ChampionshipFormat) format?: ChampionshipFormat;
  @IsOptional() @IsInt() @Min(2) @Max(16) groupCount?: number;
}

@Controller('championships')
@UseGuards(AuthGuard('jwt'))
export class ChampionshipsController {
  constructor(
    private readonly repo: PrismaChampionshipRepository,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  findAll(@Request() req: { user: { userId: string; role: string } }) {
    if (req.user.role === 'ADMIN') return this.repo.findAll();
    return this.repo.findAll(req.user.userId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.repo.findById(id);
  }

  @Post()
  async create(@Body() dto: CreateChampionshipDto, @Request() req: { user: { userId: string } }) {
    const format = dto.format ?? 'LEAGUE';
    const championship = await this.repo.create({
      name: dto.name,
      season: dto.season,
      startDate: dto.startDate,
      endDate: dto.endDate,
      format,
      groupCount: format === 'GROUPS_CUP' ? dto.groupCount ?? 4 : null,
      ownerId: req.user.userId,
    });

    if (format === 'GROUPS_CUP') {
      const count = dto.groupCount ?? 4;
      await this.prisma.group.createMany({
        data: Array.from({ length: count }, (_, i) => ({
          championshipId: championship.id,
          name: `Grupo ${String.fromCharCode(65 + i)}`,
        })),
      });
    }

    return championship;
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateChampionshipDto) {
    return this.repo.update(id, { ...dto });
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.repo.softDelete(id);
    return { message: 'Campeonato excluído' };
  }
}
