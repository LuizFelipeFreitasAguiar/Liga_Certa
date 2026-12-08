import { Module } from '@nestjs/common';
import { ChampionshipsController } from './controllers/championships.controller';
import { PrismaChampionshipRepository } from './repositories/prisma-championship.repository';
import { PrismaModule } from '../../infra/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ChampionshipsController],
  providers: [PrismaChampionshipRepository],
  exports: [PrismaChampionshipRepository],
})
export class ChampionshipsModule {}
