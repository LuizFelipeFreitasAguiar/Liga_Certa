import { PrismaClient, UserRole, ChampionshipFormat } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();
const R2 = process.env.R2_PUBLIC_BASE_URL || 'https://pub-e3b287d630ed4ff89e26a007f47741e1.r2.dev';

async function main() {
  const passwordHash = await bcrypt.hash('admin123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@ligacerta.app' },
    update: {},
    create: {
      name: 'Admin Liga Certa',
      email: 'admin@ligacerta.app',
      passwordHash,
      role: UserRole.ADMIN,
    },
  });

  const organizer = await prisma.user.upsert({
    where: { email: 'org@ligacerta.app' },
    update: {},
    create: {
      name: 'Organizador Demo',
      email: 'org@ligacerta.app',
      passwordHash,
      role: UserRole.ORGANIZER,
    },
  });

  const championship = await prisma.championship.create({
    data: {
      name: 'Liga Certa Demo 2026',
      season: '2026',
      status: 'ACTIVE',
      format: ChampionshipFormat.LEAGUE,
      ownerId: organizer.id,
      startDate: new Date('2026-03-01'),
      endDate: new Date('2026-11-30'),
    },
  });

  await prisma.inviteLink.create({
    data: {
      slug: `liga-certa-demo-${championship.id.slice(0, 8)}`,
      type: 'CHAMPIONSHIP',
      championshipId: championship.id,
    },
  });

  const teamDefs = [
    { name: 'Águias FC', shortName: 'AGU', logo: 'sample-aguia.svg' },
    { name: 'Leões United', shortName: 'LEO', logo: 'sample-leao.svg' },
    { name: 'Falcões SC', shortName: 'FAL', logo: 'sample-falcao.svg' },
    { name: 'Tubarões EC', shortName: 'TUB', logo: 'sample-tubarao.svg' },
  ];

  const teams = [];
  for (const t of teamDefs) {
    const team = await prisma.team.create({
      data: {
        name: t.name,
        shortName: t.shortName,
        championshipId: championship.id,
        shieldUrl: `${R2}/logos/${t.logo}`,
      },
    });
    teams.push(team);

    await prisma.standing.create({
      data: { teamId: team.id, championshipId: championship.id },
    });

    for (let n = 1; n <= 5; n++) {
      await prisma.player.create({
        data: {
          name: `Atleta ${t.shortName} ${n}`,
          number: n,
          position: n === 1 ? 'Goleiro' : n <= 3 ? 'Zagueiro' : 'Atacante',
          teamId: team.id,
        },
      });
    }

    await prisma.coach.create({
      data: { name: `Técnico ${t.shortName}`, teamId: team.id },
    });

    await prisma.staffMember.create({
      data: { name: `Fisioterapeuta ${t.shortName}`, role: 'PHYSIO', teamId: team.id },
    });
  }

  await prisma.user.upsert({
    where: { email: 'time@ligacerta.app' },
    update: { teamId: teams[0].id, role: UserRole.TEAM },
    create: {
      name: 'Conta Time Águias',
      email: 'time@ligacerta.app',
      passwordHash,
      role: UserRole.TEAM,
      teamId: teams[0].id,
    },
  });

  const round = await prisma.round.create({
    data: {
      number: 1,
      name: 'Rodada 1',
      stage: 'LEAGUE',
      championshipId: championship.id,
    },
  });

  const m1 = await prisma.match.create({
    data: {
      homeTeamId: teams[0].id,
      awayTeamId: teams[1].id,
      homeScore: 2,
      awayScore: 1,
      status: 'FINISHED',
      scheduledAt: new Date('2026-03-08T15:00:00Z'),
      venue: 'Arena Liga Certa',
      referee: 'Árbitro Demo',
      roundId: round.id,
    },
  });

  await prisma.matchSheet.create({
    data: {
      matchId: m1.id,
      notes: 'Partida disputada sem intercorrências.',
      publishedAt: new Date(),
    },
  });

  const homePlayers = await prisma.player.findMany({ where: { teamId: teams[0].id }, take: 2 });
  for (const [i, p] of homePlayers.entries()) {
    await prisma.goal.create({
      data: { minute: 12 + i * 30, playerId: p.id, matchId: m1.id },
    });
  }

  await prisma.match.create({
    data: {
      homeTeamId: teams[2].id,
      awayTeamId: teams[3].id,
      status: 'SCHEDULED',
      scheduledAt: new Date('2026-03-08T18:00:00Z'),
      venue: 'Estádio Central',
      roundId: round.id,
    },
  });

  // Recalcula classificação básica da partida finalizada
  await prisma.standing.update({
    where: { teamId_championshipId: { teamId: teams[0].id, championshipId: championship.id } },
    data: { played: 1, wins: 1, goalsFor: 2, goalsAgainst: 1, points: 3 },
  });
  await prisma.standing.update({
    where: { teamId_championshipId: { teamId: teams[1].id, championshipId: championship.id } },
    data: { played: 1, losses: 1, goalsFor: 1, goalsAgainst: 2, points: 0 },
  });

  console.log('Seed OK');
  console.log('Admin: admin@ligacerta.app / admin123');
  console.log('Org:   org@ligacerta.app / admin123');
  console.log('Time:  time@ligacerta.app / admin123');
  console.log('Admin id:', admin.id);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
