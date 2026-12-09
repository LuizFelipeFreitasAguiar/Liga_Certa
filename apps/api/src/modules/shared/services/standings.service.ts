import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infra/prisma/prisma.service';

@Injectable()
export class StandingsService {
  constructor(private readonly prisma: PrismaService) {}

  async recalculate(championshipId: string) {
    const teams = await this.prisma.team.findMany({
      where: { championshipId, deletedAt: null },
      select: { id: true },
    });

    const finished = await this.prisma.match.findMany({
      where: {
        deletedAt: null,
        status: 'FINISHED',
        homeScore: { not: null },
        awayScore: { not: null },
        round: { championshipId, deletedAt: null },
      },
      select: {
        homeTeamId: true,
        awayTeamId: true,
        homeScore: true,
        awayScore: true,
      },
    });

    const table = new Map(
      teams.map((t) => [
        t.id,
        { played: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, points: 0 },
      ]),
    );

    for (const match of finished) {
      const home = table.get(match.homeTeamId);
      const away = table.get(match.awayTeamId);
      if (!home || !away) continue;

      const hs = match.homeScore ?? 0;
      const as = match.awayScore ?? 0;

      home.played += 1;
      away.played += 1;
      home.goalsFor += hs;
      home.goalsAgainst += as;
      away.goalsFor += as;
      away.goalsAgainst += hs;

      if (hs > as) {
        home.wins += 1;
        home.points += 3;
        away.losses += 1;
      } else if (hs < as) {
        away.wins += 1;
        away.points += 3;
        home.losses += 1;
      } else {
        home.draws += 1;
        away.draws += 1;
        home.points += 1;
        away.points += 1;
      }
    }

    await Promise.all(
      [...table.entries()].map(([teamId, stats]) =>
        this.prisma.standing.upsert({
          where: { teamId_championshipId: { teamId, championshipId } },
          create: { teamId, championshipId, ...stats },
          update: { ...stats, deletedAt: null },
        }),
      ),
    );

    return this.prisma.standing.findMany({
      where: { championshipId, deletedAt: null },
      include: { team: true },
      orderBy: [{ points: 'desc' }, { goalsFor: 'desc' }],
    });
  }
}
