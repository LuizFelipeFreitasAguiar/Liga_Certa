import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Body,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Response } from 'express';
import { IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../../../infra/prisma/prisma.service';

class UpdateSheetDto {
  @IsOptional() @IsString() notes?: string;
  @IsOptional() homeLineupJson?: unknown;
  @IsOptional() awayLineupJson?: unknown;
  @IsOptional() eventsJson?: unknown;
}

class CreateStaffDto {
  @IsString() name!: string;
  @IsString() teamId!: string;
  @IsOptional() @IsString() role?: string;
}

@Controller()
@UseGuards(AuthGuard('jwt'))
export class ReportsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('rounds')
  async listRounds(@Query('championshipId') championshipId: string) {
    if (!championshipId) return [];
    return this.prisma.round.findMany({
      where: { championshipId, deletedAt: null },
      orderBy: { number: 'asc' },
      include: { _count: { select: { matches: true } } },
    });
  }

  @Get('championships/:id/bracket')
  async bracket(@Param('id') id: string) {
    const championship = await this.prisma.championship.findFirst({
      where: { id, deletedAt: null },
    });
    if (!championship) throw new NotFoundException('Campeonato não encontrado');

    const rounds = await this.prisma.round.findMany({
      where: {
        championshipId: id,
        deletedAt: null,
        stage: { notIn: ['LEAGUE', 'GROUP'] },
      },
      orderBy: { number: 'asc' },
      include: {
        matches: {
          where: { deletedAt: null },
          include: { homeTeam: true, awayTeam: true },
          orderBy: { bracketSlot: 'asc' },
        },
      },
    });

    const groups = await this.prisma.group.findMany({
      where: { championshipId: id, deletedAt: null },
      include: { teams: { where: { deletedAt: null } } },
      orderBy: { name: 'asc' },
    });

    return { championship, rounds, groups };
  }

  @Get('matches/:id/sheet')
  async getSheet(@Param('id') id: string) {
    const match = await this.prisma.match.findFirst({
      where: { id, deletedAt: null },
      include: {
        homeTeam: { include: { players: { where: { deletedAt: null }, orderBy: { number: 'asc' } } } },
        awayTeam: { include: { players: { where: { deletedAt: null }, orderBy: { number: 'asc' } } } },
        goals: { where: { deletedAt: null }, include: { player: true } },
        sheet: true,
        round: { include: { championship: true } },
      },
    });
    if (!match) throw new NotFoundException('Partida não encontrada');

    let sheet = match.sheet;
    if (!sheet) {
      sheet = await this.prisma.matchSheet.create({ data: { matchId: id } });
    }

    return { ...match, sheet };
  }

  @Patch('matches/:id/sheet')
  async updateSheet(@Param('id') id: string, @Body() dto: UpdateSheetDto) {
    const match = await this.prisma.match.findFirst({ where: { id, deletedAt: null } });
    if (!match) throw new NotFoundException('Partida não encontrada');

    return this.prisma.matchSheet.upsert({
      where: { matchId: id },
      create: {
        matchId: id,
        notes: dto.notes,
        homeLineupJson: dto.homeLineupJson as never,
        awayLineupJson: dto.awayLineupJson as never,
        eventsJson: dto.eventsJson as never,
      },
      update: {
        notes: dto.notes,
        homeLineupJson: dto.homeLineupJson as never,
        awayLineupJson: dto.awayLineupJson as never,
        eventsJson: dto.eventsJson as never,
      },
    });
  }

  @Get('reports/round')
  async roundReport(
    @Query('championshipId') championshipId: string,
    @Query('roundNumber') roundNumber: string,
    @Query('format') format: string = 'json',
    @Res({ passthrough: true }) res: Response,
  ) {
    const number = Number(roundNumber || 1);
    const round = await this.prisma.round.findFirst({
      where: { championshipId, number, deletedAt: null },
      include: {
        championship: true,
        matches: {
          where: { deletedAt: null },
          include: {
            homeTeam: true,
            awayTeam: true,
            goals: { where: { deletedAt: null }, include: { player: true } },
            sheet: true,
          },
          orderBy: { scheduledAt: 'asc' },
        },
      },
    });

    if (!round) throw new NotFoundException('Rodada não encontrada');

    const payload = {
      championship: round.championship.name,
      season: round.championship.season,
      round: round.number,
      roundName: round.name ?? `Rodada ${round.number}`,
      matches: round.matches.map((m) => ({
        id: m.id,
        home: m.homeTeam.name,
        away: m.awayTeam.name,
        homeScore: m.homeScore,
        awayScore: m.awayScore,
        status: m.status,
        scheduledAt: m.scheduledAt,
        venue: m.venue,
        referee: m.referee,
        goals: m.goals.map((g) => ({
          minute: g.minute,
          player: g.player.name,
        })),
        notes: m.sheet?.notes ?? '',
      })),
    };

    if (format === 'json') return payload;

    const fileBase = `rodada-${round.number}-${round.championship.name}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-');

    if (format === 'csv' || format === 'excel') {
      const header = 'Mandante;Visitante;Placar;Status;Data;Local;Árbitro';
      const lines = payload.matches.map(
        (m) =>
          `${m.home};${m.away};${m.homeScore ?? '-'}x${m.awayScore ?? '-'};${m.status};${new Date(m.scheduledAt).toLocaleString('pt-BR')};${m.venue ?? ''};${m.referee ?? ''}`,
      );
      const body = [header, ...lines].join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${fileBase}.csv"`);
      return body;
    }

    if (format === 'txt') {
      const body = [
        `Liga Certa — ${payload.championship} (${payload.season})`,
        payload.roundName,
        ''.padEnd(40, '-'),
        ...payload.matches.map(
          (m) =>
            `${m.home} ${m.homeScore ?? '-'} x ${m.awayScore ?? '-'} ${m.away} | ${new Date(m.scheduledAt).toLocaleString('pt-BR')} | ${m.status}`,
        ),
      ].join('\n');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${fileBase}.txt"`);
      return body;
    }

    const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"/><title>${payload.roundName}</title>
<style>
body{font-family:Arial,sans-serif;padding:24px;color:#0f172a}
h1{font-size:20px;margin:0 0 4px}h2{font-size:14px;color:#64748b;font-weight:500;margin:0 0 20px}
table{width:100%;border-collapse:collapse}th,td{border:1px solid #e2e8f0;padding:10px;text-align:left;font-size:13px}
th{background:#0f766e;color:#fff}@media print{button{display:none}}
</style></head><body>
<button onclick="window.print()">Imprimir</button>
<h1>${payload.championship}</h1>
<h2>${payload.roundName} — ${payload.season}</h2>
<table><thead><tr><th>Mandante</th><th>Placar</th><th>Visitante</th><th>Data</th><th>Status</th></tr></thead>
<tbody>
${payload.matches
  .map(
    (m) =>
      `<tr><td>${m.home}</td><td>${m.homeScore ?? '-'} x ${m.awayScore ?? '-'}</td><td>${m.away}</td><td>${new Date(m.scheduledAt).toLocaleString('pt-BR')}</td><td>${m.status}</td></tr>`,
  )
  .join('')}
</tbody></table>
</body></html>`;

    if (format === 'pdf' || format === 'html') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      if (format === 'pdf') {
        res.setHeader('Content-Disposition', `inline; filename="${fileBase}.html"`);
      } else {
        res.setHeader('Content-Disposition', `attachment; filename="${fileBase}.html"`);
      }
      return html;
    }

    return payload;
  }

  @Get('staff')
  listStaff(@Query('teamId') teamId?: string) {
    return this.prisma.staffMember.findMany({
      where: { deletedAt: null, ...(teamId ? { teamId } : {}) },
      orderBy: { name: 'asc' },
    });
  }

  @Post('staff')
  createStaff(@Body() dto: CreateStaffDto) {
    return this.prisma.staffMember.create({
      data: {
        name: dto.name,
        teamId: dto.teamId,
        role: (dto.role as never) ?? 'OTHER',
      },
    });
  }

  @Patch('staff/:id')
  updateStaff(@Param('id') id: string, @Body() dto: Partial<CreateStaffDto>) {
    return this.prisma.staffMember.update({
      where: { id },
      data: {
        ...(dto.name ? { name: dto.name } : {}),
        ...(dto.role ? { role: dto.role as never } : {}),
        ...(dto.teamId ? { teamId: dto.teamId } : {}),
      },
    });
  }
}
