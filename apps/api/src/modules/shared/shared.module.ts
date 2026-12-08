import { Module } from '@nestjs/common';
import {
  PlayersController,
  CoachesController,
  MatchesController,
  StandingsController,
  GoalsController,
  StatisticsController,
  PublicController,
} from './controllers/resource-controllers';
import { ReportsController } from './controllers/reports.controller';
import {
  PrismaPlayerRepository,
  PrismaCoachRepository,
  PrismaMatchRepository,
  PrismaStandingRepository,
  PrismaGoalRepository,
  PrismaInviteLinkRepository,
} from './repositories/prisma-repositories';
import { StandingsService } from './services/standings.service';

@Module({
  controllers: [
    PlayersController,
    CoachesController,
    MatchesController,
    StandingsController,
    GoalsController,
    StatisticsController,
    PublicController,
    ReportsController,
  ],
  providers: [
    PrismaPlayerRepository,
    PrismaCoachRepository,
    PrismaMatchRepository,
    PrismaStandingRepository,
    PrismaGoalRepository,
    PrismaInviteLinkRepository,
    StandingsService,
  ],
  exports: [StandingsService],
})
export class SharedModule {}
