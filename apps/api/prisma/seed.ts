import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('admin123', 10);

  // Desvincula times das contas antes de limpar
  await prisma.user.updateMany({ data: { teamId: null } });

  // Limpa dados de negócio, mantém só o admin
  await prisma.goal.deleteMany();
  await prisma.matchSheet.deleteMany();
  await prisma.match.deleteMany();
  await prisma.round.deleteMany();
  await prisma.standing.deleteMany();
  await prisma.player.deleteMany();
  await prisma.coach.deleteMany();
  await prisma.staffMember.deleteMany();
  await prisma.inviteLink.deleteMany();
  await prisma.team.deleteMany();
  await prisma.group.deleteMany();
  await prisma.championship.deleteMany();
  await prisma.settings.deleteMany().catch(() => undefined);
  await prisma.user.deleteMany({ where: { email: { not: 'admin@ligacerta.app' } } });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@ligacerta.app' },
    update: {
      name: 'Admin Liga Certa',
      passwordHash,
      role: UserRole.ADMIN,
      teamId: null,
      deletedAt: null,
      maxTeams: 9999,
      planExpiresAt: null,
    },
    create: {
      name: 'Admin Liga Certa',
      email: 'admin@ligacerta.app',
      passwordHash,
      role: UserRole.ADMIN,
      maxTeams: 9999,
    },
  });

  console.log('Seed limpo OK — apenas admin');
  console.log('Admin: admin@ligacerta.app / admin123');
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
