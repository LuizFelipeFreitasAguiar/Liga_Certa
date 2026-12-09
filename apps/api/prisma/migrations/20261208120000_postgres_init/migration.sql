-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'ORGANIZER', 'TEAM', 'VIEWER');
CREATE TYPE "ChampionshipStatus" AS ENUM ('DRAFT', 'ACTIVE', 'FINISHED');
CREATE TYPE "ChampionshipFormat" AS ENUM ('LEAGUE', 'CUP', 'GROUPS_CUP');
CREATE TYPE "MatchStatus" AS ENUM ('SCHEDULED', 'LIVE', 'FINISHED', 'CANCELLED');
CREATE TYPE "InviteLinkType" AS ENUM ('CHAMPIONSHIP', 'TEAM', 'FAN');
CREATE TYPE "StaffRole" AS ENUM ('HEAD_COACH', 'ASSISTANT', 'PHYSIO', 'DELEGATE', 'OTHER');
CREATE TYPE "BracketStage" AS ENUM ('ROUND_OF_32', 'ROUND_OF_16', 'QUARTERFINAL', 'SEMIFINAL', 'THIRD_PLACE', 'FINAL', 'GROUP', 'LEAGUE');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'ORGANIZER',
    "avatar_url" VARCHAR(500),
    "team_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "championships" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "season" VARCHAR(20) NOT NULL,
    "banner_url" VARCHAR(500),
    "status" "ChampionshipStatus" NOT NULL DEFAULT 'DRAFT',
    "format" "ChampionshipFormat" NOT NULL DEFAULT 'LEAGUE',
    "group_count" INTEGER,
    "start_date" TIMESTAMP(3),
    "end_date" TIMESTAMP(3),
    "owner_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "championships_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "groups" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "championship_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "groups_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "teams" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "short_name" VARCHAR(10) NOT NULL,
    "shield_url" VARCHAR(500),
    "championship_id" TEXT NOT NULL,
    "group_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "players" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "number" INTEGER NOT NULL,
    "position" VARCHAR(50) NOT NULL,
    "photo_url" VARCHAR(500),
    "team_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "players_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "coaches" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "team_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "coaches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "staff_members" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "role" "StaffRole" NOT NULL DEFAULT 'OTHER',
    "team_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "staff_members_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "rounds" (
    "id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "name" VARCHAR(100),
    "stage" "BracketStage" NOT NULL DEFAULT 'LEAGUE',
    "championship_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "rounds_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "matches" (
    "id" TEXT NOT NULL,
    "home_team_id" TEXT NOT NULL,
    "away_team_id" TEXT NOT NULL,
    "home_score" INTEGER,
    "away_score" INTEGER,
    "status" "MatchStatus" NOT NULL DEFAULT 'SCHEDULED',
    "scheduled_at" TIMESTAMP(3) NOT NULL,
    "venue" VARCHAR(200),
    "referee" VARCHAR(200),
    "round_id" TEXT NOT NULL,
    "bracket_slot" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "match_sheets" (
    "id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "home_lineup_json" JSONB,
    "away_lineup_json" JSONB,
    "events_json" JSONB,
    "notes" TEXT,
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "match_sheets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "goals" (
    "id" TEXT NOT NULL,
    "minute" INTEGER NOT NULL,
    "player_id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "goals_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "standings" (
    "id" TEXT NOT NULL,
    "team_id" TEXT NOT NULL,
    "championship_id" TEXT NOT NULL,
    "played" INTEGER NOT NULL DEFAULT 0,
    "wins" INTEGER NOT NULL DEFAULT 0,
    "draws" INTEGER NOT NULL DEFAULT 0,
    "losses" INTEGER NOT NULL DEFAULT 0,
    "goals_for" INTEGER NOT NULL DEFAULT 0,
    "goals_against" INTEGER NOT NULL DEFAULT 0,
    "points" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "standings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "invite_links" (
    "id" TEXT NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "type" "InviteLinkType" NOT NULL,
    "championship_id" TEXT,
    "team_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "invite_links_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "settings" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "email_notifications" BOOLEAN NOT NULL DEFAULT true,
    "theme" VARCHAR(20) NOT NULL DEFAULT 'light',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);

-- Indexes & uniques
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE INDEX "users_email_idx" ON "users"("email");
CREATE INDEX "users_role_idx" ON "users"("role");
CREATE INDEX "users_team_id_idx" ON "users"("team_id");
CREATE INDEX "users_deleted_at_idx" ON "users"("deleted_at");

CREATE INDEX "championships_owner_id_idx" ON "championships"("owner_id");
CREATE INDEX "championships_status_idx" ON "championships"("status");
CREATE INDEX "championships_format_idx" ON "championships"("format");
CREATE INDEX "championships_deleted_at_idx" ON "championships"("deleted_at");

CREATE UNIQUE INDEX "groups_championship_id_name_key" ON "groups"("championship_id", "name");
CREATE INDEX "groups_championship_id_idx" ON "groups"("championship_id");

CREATE INDEX "teams_championship_id_idx" ON "teams"("championship_id");
CREATE INDEX "teams_group_id_idx" ON "teams"("group_id");
CREATE INDEX "teams_deleted_at_idx" ON "teams"("deleted_at");

CREATE UNIQUE INDEX "players_team_id_number_key" ON "players"("team_id", "number");
CREATE INDEX "players_team_id_idx" ON "players"("team_id");
CREATE INDEX "players_deleted_at_idx" ON "players"("deleted_at");

CREATE INDEX "coaches_team_id_idx" ON "coaches"("team_id");
CREATE INDEX "coaches_deleted_at_idx" ON "coaches"("deleted_at");

CREATE INDEX "staff_members_team_id_idx" ON "staff_members"("team_id");
CREATE INDEX "staff_members_deleted_at_idx" ON "staff_members"("deleted_at");

CREATE UNIQUE INDEX "rounds_championship_id_number_key" ON "rounds"("championship_id", "number");
CREATE INDEX "rounds_championship_id_idx" ON "rounds"("championship_id");

CREATE INDEX "matches_round_id_idx" ON "matches"("round_id");
CREATE INDEX "matches_home_team_id_idx" ON "matches"("home_team_id");
CREATE INDEX "matches_away_team_id_idx" ON "matches"("away_team_id");
CREATE INDEX "matches_status_idx" ON "matches"("status");
CREATE INDEX "matches_scheduled_at_idx" ON "matches"("scheduled_at");
CREATE INDEX "matches_deleted_at_idx" ON "matches"("deleted_at");

CREATE UNIQUE INDEX "match_sheets_match_id_key" ON "match_sheets"("match_id");

CREATE INDEX "goals_player_id_idx" ON "goals"("player_id");
CREATE INDEX "goals_match_id_idx" ON "goals"("match_id");
CREATE INDEX "goals_deleted_at_idx" ON "goals"("deleted_at");

CREATE UNIQUE INDEX "standings_team_id_championship_id_key" ON "standings"("team_id", "championship_id");
CREATE INDEX "standings_championship_id_idx" ON "standings"("championship_id");
CREATE INDEX "standings_points_idx" ON "standings"("points");

CREATE UNIQUE INDEX "invite_links_slug_key" ON "invite_links"("slug");
CREATE INDEX "invite_links_slug_idx" ON "invite_links"("slug");
CREATE INDEX "invite_links_type_idx" ON "invite_links"("type");

CREATE UNIQUE INDEX "settings_user_id_key" ON "settings"("user_id");

-- Foreign keys
ALTER TABLE "championships" ADD CONSTRAINT "championships_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "groups" ADD CONSTRAINT "groups_championship_id_fkey" FOREIGN KEY ("championship_id") REFERENCES "championships"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "teams" ADD CONSTRAINT "teams_championship_id_fkey" FOREIGN KEY ("championship_id") REFERENCES "championships"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "teams" ADD CONSTRAINT "teams_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "users" ADD CONSTRAINT "users_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "players" ADD CONSTRAINT "players_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "coaches" ADD CONSTRAINT "coaches_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "staff_members" ADD CONSTRAINT "staff_members_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "rounds" ADD CONSTRAINT "rounds_championship_id_fkey" FOREIGN KEY ("championship_id") REFERENCES "championships"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "matches" ADD CONSTRAINT "matches_home_team_id_fkey" FOREIGN KEY ("home_team_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "matches" ADD CONSTRAINT "matches_away_team_id_fkey" FOREIGN KEY ("away_team_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "matches" ADD CONSTRAINT "matches_round_id_fkey" FOREIGN KEY ("round_id") REFERENCES "rounds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "match_sheets" ADD CONSTRAINT "match_sheets_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "goals" ADD CONSTRAINT "goals_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "goals" ADD CONSTRAINT "goals_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "standings" ADD CONSTRAINT "standings_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "standings" ADD CONSTRAINT "standings_championship_id_fkey" FOREIGN KEY ("championship_id") REFERENCES "championships"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invite_links" ADD CONSTRAINT "invite_links_championship_id_fkey" FOREIGN KEY ("championship_id") REFERENCES "championships"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "invite_links" ADD CONSTRAINT "invite_links_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "settings" ADD CONSTRAINT "settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
