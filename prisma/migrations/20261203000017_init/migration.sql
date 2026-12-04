-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'COACH', 'PLAYER');

-- CreateEnum
CREATE TYPE "SeasonStatus" AS ENUM ('PLANNED', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CompetitionStatus" AS ENUM ('DRAFT', 'REGISTRATION', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RegistrationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "CompetitionPlayerStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "MatchStatus" AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'PENDING_APPROVAL', 'APPROVED', 'POSTPONED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MatchEventType" AS ENUM ('GOAL', 'OWN_GOAL', 'YELLOW_CARD', 'RED_CARD', 'SUBSTITUTION', 'PENALTY_SCORED', 'PENALTY_MISSED');

-- CreateEnum
CREATE TYPE "NewsStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('IMAGE', 'VIDEO');

-- CreateEnum
CREATE TYPE "MediaStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AssignmentRole" AS ENUM ('HEAD_COACH', 'ASSISTANT_COACH');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coach_profiles" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "phone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "coach_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coach_assignments" (
    "id" UUID NOT NULL,
    "coachId" UUID NOT NULL,
    "clubId" UUID NOT NULL,
    "role" "AssignmentRole" NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "coach_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "player_profiles" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "clubId" UUID NOT NULL,
    "fullName" TEXT NOT NULL,
    "photoUrl" TEXT,
    "birthDate" DATE NOT NULL,
    "position" TEXT,
    "jerseyNumber" INTEGER,
    "school" TEXT,
    "address" TEXT,
    "guardianName" TEXT,
    "guardianPhone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "player_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "player_invitations" (
    "id" UUID NOT NULL,
    "playerId" UUID NOT NULL,
    "createdBy" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "player_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clubs" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "logoUrl" TEXT,
    "city" TEXT,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clubs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "age_categories" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "minAge" INTEGER NOT NULL,
    "maxAge" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "age_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seasons" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" "SeasonStatus" NOT NULL DEFAULT 'PLANNED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "seasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competitions" (
    "id" UUID NOT NULL,
    "seasonId" UUID NOT NULL,
    "ageCategoryId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "status" "CompetitionStatus" NOT NULL DEFAULT 'DRAFT',
    "winPoints" INTEGER NOT NULL DEFAULT 3,
    "drawPoints" INTEGER NOT NULL DEFAULT 1,
    "lossPoints" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "competitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competition_clubs" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "clubId" UUID NOT NULL,
    "status" "RegistrationStatus" NOT NULL DEFAULT 'PENDING',
    "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "competition_clubs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competition_players" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "competitionClubId" UUID NOT NULL,
    "clubId" UUID NOT NULL,
    "playerProfileId" UUID NOT NULL,
    "seasonId" UUID NOT NULL,
    "jerseyNumber" INTEGER,
    "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ageAtRegistration" INTEGER NOT NULL,
    "status" "CompetitionPlayerStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "competition_players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "matches" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "homeCompetitionClubId" UUID NOT NULL,
    "awayCompetitionClubId" UUID NOT NULL,
    "kickoffAt" TIMESTAMP(3) NOT NULL,
    "venue" TEXT,
    "round" INTEGER,
    "leg" INTEGER NOT NULL DEFAULT 1,
    "homeScore" INTEGER,
    "awayScore" INTEGER,
    "status" "MatchStatus" NOT NULL DEFAULT 'SCHEDULED',
    "approvedBy" UUID,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_players" (
    "id" UUID NOT NULL,
    "matchId" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "competitionClubId" UUID NOT NULL,
    "competitionPlayerId" UUID NOT NULL,
    "isStarter" BOOLEAN NOT NULL DEFAULT false,
    "appeared" BOOLEAN NOT NULL DEFAULT false,
    "minutesPlayed" INTEGER NOT NULL DEFAULT 0,
    "positionSnapshot" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "match_players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_events" (
    "id" UUID NOT NULL,
    "matchId" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "playerMatchId" UUID,
    "relatedPlayerMatchId" UUID,
    "assistMatchPlayerId" UUID,
    "eventType" "MatchEventType" NOT NULL,
    "minute" INTEGER NOT NULL,
    "addedTime" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_mvps" (
    "id" UUID NOT NULL,
    "matchId" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "matchPlayerId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_mvps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "standings" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "competitionClubId" UUID NOT NULL,
    "played" INTEGER NOT NULL DEFAULT 0,
    "won" INTEGER NOT NULL DEFAULT 0,
    "drawn" INTEGER NOT NULL DEFAULT 0,
    "lost" INTEGER NOT NULL DEFAULT 0,
    "goalsFor" INTEGER NOT NULL DEFAULT 0,
    "goalsAgainst" INTEGER NOT NULL DEFAULT 0,
    "points" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "standings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "standing_adjustments" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "competitionClubId" UUID NOT NULL,
    "pointsDelta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "standing_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "news" (
    "id" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "coverImageUrl" TEXT,
    "status" "NewsStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "news_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_media" (
    "id" UUID NOT NULL,
    "matchId" UUID NOT NULL,
    "uploadedBy" UUID NOT NULL,
    "mediaType" "MediaType" NOT NULL,
    "mediaUrl" TEXT NOT NULL,
    "caption" TEXT,
    "status" "MediaStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "match_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actorId" UUID,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "beforeData" JSONB,
    "afterData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "coach_profiles_userId_key" ON "coach_profiles"("userId");

-- CreateIndex
CREATE INDEX "coach_profiles_userId_idx" ON "coach_profiles"("userId");

-- CreateIndex
CREATE INDEX "coach_assignments_clubId_endedAt_idx" ON "coach_assignments"("clubId", "endedAt");

-- CreateIndex
CREATE INDEX "coach_assignments_coachId_endedAt_idx" ON "coach_assignments"("coachId", "endedAt");

-- CreateIndex
CREATE UNIQUE INDEX "coach_assignments_coachId_clubId_startedAt_key" ON "coach_assignments"("coachId", "clubId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "player_profiles_userId_key" ON "player_profiles"("userId");

-- CreateIndex
CREATE INDEX "player_profiles_clubId_fullName_idx" ON "player_profiles"("clubId", "fullName");

-- CreateIndex
CREATE INDEX "player_profiles_birthDate_idx" ON "player_profiles"("birthDate");

-- CreateIndex
CREATE UNIQUE INDEX "player_profiles_id_clubId_key" ON "player_profiles"("id", "clubId");

-- CreateIndex
CREATE UNIQUE INDEX "player_invitations_tokenHash_key" ON "player_invitations"("tokenHash");

-- CreateIndex
CREATE INDEX "player_invitations_playerId_expiresAt_idx" ON "player_invitations"("playerId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "clubs_name_key" ON "clubs"("name");

-- CreateIndex
CREATE UNIQUE INDEX "age_categories_name_key" ON "age_categories"("name");

-- CreateIndex
CREATE INDEX "age_categories_minAge_maxAge_idx" ON "age_categories"("minAge", "maxAge");

-- CreateIndex
CREATE UNIQUE INDEX "seasons_name_key" ON "seasons"("name");

-- CreateIndex
CREATE INDEX "seasons_year_status_idx" ON "seasons"("year", "status");

-- CreateIndex
CREATE INDEX "competitions_status_seasonId_idx" ON "competitions"("status", "seasonId");

-- CreateIndex
CREATE UNIQUE INDEX "competitions_seasonId_ageCategoryId_key" ON "competitions"("seasonId", "ageCategoryId");

-- CreateIndex
CREATE UNIQUE INDEX "competitions_id_seasonId_key" ON "competitions"("id", "seasonId");

-- CreateIndex
CREATE INDEX "competition_clubs_clubId_status_idx" ON "competition_clubs"("clubId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "competition_clubs_competitionId_clubId_key" ON "competition_clubs"("competitionId", "clubId");

-- CreateIndex
CREATE UNIQUE INDEX "competition_clubs_id_competitionId_key" ON "competition_clubs"("id", "competitionId");

-- CreateIndex
CREATE UNIQUE INDEX "competition_clubs_id_competitionId_clubId_key" ON "competition_clubs"("id", "competitionId", "clubId");

-- CreateIndex
CREATE INDEX "competition_players_competitionClubId_status_idx" ON "competition_players"("competitionClubId", "status");

-- CreateIndex
CREATE INDEX "competition_players_competitionId_seasonId_idx" ON "competition_players"("competitionId", "seasonId");

-- CreateIndex
CREATE UNIQUE INDEX "competition_players_playerProfileId_seasonId_key" ON "competition_players"("playerProfileId", "seasonId");

-- CreateIndex
CREATE UNIQUE INDEX "competition_players_id_competitionId_key" ON "competition_players"("id", "competitionId");

-- CreateIndex
CREATE UNIQUE INDEX "competition_players_id_competitionId_competitionClubId_key" ON "competition_players"("id", "competitionId", "competitionClubId");

-- CreateIndex
CREATE INDEX "matches_competitionId_kickoffAt_idx" ON "matches"("competitionId", "kickoffAt");

-- CreateIndex
CREATE INDEX "matches_status_kickoffAt_idx" ON "matches"("status", "kickoffAt");

-- CreateIndex
CREATE UNIQUE INDEX "matches_id_competitionId_key" ON "matches"("id", "competitionId");

-- CreateIndex
CREATE UNIQUE INDEX "matches_competitionId_round_leg_homeCompetitionClubId_awayC_key" ON "matches"("competitionId", "round", "leg", "homeCompetitionClubId", "awayCompetitionClubId");

-- CreateIndex
CREATE INDEX "match_players_competitionPlayerId_matchId_idx" ON "match_players"("competitionPlayerId", "matchId");

-- CreateIndex
CREATE UNIQUE INDEX "match_players_matchId_competitionPlayerId_key" ON "match_players"("matchId", "competitionPlayerId");

-- CreateIndex
CREATE UNIQUE INDEX "match_players_id_matchId_key" ON "match_players"("id", "matchId");

-- CreateIndex
CREATE UNIQUE INDEX "match_players_id_matchId_competitionId_key" ON "match_players"("id", "matchId", "competitionId");

-- CreateIndex
CREATE INDEX "match_events_matchId_eventType_minute_idx" ON "match_events"("matchId", "eventType", "minute");

-- CreateIndex
CREATE INDEX "match_events_playerMatchId_idx" ON "match_events"("playerMatchId");

-- CreateIndex
CREATE INDEX "match_events_relatedPlayerMatchId_idx" ON "match_events"("relatedPlayerMatchId");

-- CreateIndex
CREATE INDEX "match_events_assistMatchPlayerId_idx" ON "match_events"("assistMatchPlayerId");

-- CreateIndex
CREATE UNIQUE INDEX "match_mvps_matchId_key" ON "match_mvps"("matchId");

-- CreateIndex
CREATE INDEX "match_mvps_matchPlayerId_idx" ON "match_mvps"("matchPlayerId");

-- CreateIndex
CREATE UNIQUE INDEX "match_mvps_matchId_competitionId_key" ON "match_mvps"("matchId", "competitionId");

-- CreateIndex
CREATE UNIQUE INDEX "match_mvps_matchPlayerId_matchId_key" ON "match_mvps"("matchPlayerId", "matchId");

-- CreateIndex
CREATE INDEX "standings_competitionId_points_goalsFor_goalsAgainst_idx" ON "standings"("competitionId", "points", "goalsFor", "goalsAgainst");

-- CreateIndex
CREATE UNIQUE INDEX "standings_competitionId_competitionClubId_key" ON "standings"("competitionId", "competitionClubId");

-- CreateIndex
CREATE INDEX "standing_adjustments_competitionId_competitionClubId_create_idx" ON "standing_adjustments"("competitionId", "competitionClubId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "news_slug_key" ON "news"("slug");

-- CreateIndex
CREATE INDEX "news_status_publishedAt_idx" ON "news"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "match_media_matchId_status_idx" ON "match_media"("matchId", "status");

-- CreateIndex
CREATE INDEX "audit_logs_entityType_entityId_createdAt_idx" ON "audit_logs"("entityType", "entityId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_actorId_createdAt_idx" ON "audit_logs"("actorId", "createdAt");

-- AddForeignKey
ALTER TABLE "coach_profiles" ADD CONSTRAINT "coach_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coach_assignments" ADD CONSTRAINT "coach_assignments_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES "coach_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coach_assignments" ADD CONSTRAINT "coach_assignments_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_profiles" ADD CONSTRAINT "player_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_profiles" ADD CONSTRAINT "player_profiles_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_invitations" ADD CONSTRAINT "player_invitations_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "player_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_invitations" ADD CONSTRAINT "player_invitations_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_ageCategoryId_fkey" FOREIGN KEY ("ageCategoryId") REFERENCES "age_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_clubs" ADD CONSTRAINT "competition_clubs_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "competitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_clubs" ADD CONSTRAINT "competition_clubs_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_players" ADD CONSTRAINT "competition_players_competitionId_seasonId_fkey" FOREIGN KEY ("competitionId", "seasonId") REFERENCES "competitions"("id", "seasonId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_players" ADD CONSTRAINT "competition_players_competitionClubId_competitionId_clubId_fkey" FOREIGN KEY ("competitionClubId", "competitionId", "clubId") REFERENCES "competition_clubs"("id", "competitionId", "clubId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_players" ADD CONSTRAINT "competition_players_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_players" ADD CONSTRAINT "competition_players_playerProfileId_clubId_fkey" FOREIGN KEY ("playerProfileId", "clubId") REFERENCES "player_profiles"("id", "clubId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "competitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_homeCompetitionClubId_competitionId_fkey" FOREIGN KEY ("homeCompetitionClubId", "competitionId") REFERENCES "competition_clubs"("id", "competitionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_awayCompetitionClubId_competitionId_fkey" FOREIGN KEY ("awayCompetitionClubId", "competitionId") REFERENCES "competition_clubs"("id", "competitionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_approvedBy_fkey" FOREIGN KEY ("approvedBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_matchId_competitionId_fkey" FOREIGN KEY ("matchId", "competitionId") REFERENCES "matches"("id", "competitionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_competitionPlayerId_competitionId_competitio_fkey" FOREIGN KEY ("competitionPlayerId", "competitionId", "competitionClubId") REFERENCES "competition_players"("id", "competitionId", "competitionClubId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_events" ADD CONSTRAINT "match_events_matchId_competitionId_fkey" FOREIGN KEY ("matchId", "competitionId") REFERENCES "matches"("id", "competitionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_events" ADD CONSTRAINT "match_events_playerMatchId_matchId_competitionId_fkey" FOREIGN KEY ("playerMatchId", "matchId", "competitionId") REFERENCES "match_players"("id", "matchId", "competitionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_events" ADD CONSTRAINT "match_events_relatedPlayerMatchId_matchId_competitionId_fkey" FOREIGN KEY ("relatedPlayerMatchId", "matchId", "competitionId") REFERENCES "match_players"("id", "matchId", "competitionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_events" ADD CONSTRAINT "match_events_assistMatchPlayerId_matchId_competitionId_fkey" FOREIGN KEY ("assistMatchPlayerId", "matchId", "competitionId") REFERENCES "match_players"("id", "matchId", "competitionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_mvps" ADD CONSTRAINT "match_mvps_matchId_competitionId_fkey" FOREIGN KEY ("matchId", "competitionId") REFERENCES "matches"("id", "competitionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_mvps" ADD CONSTRAINT "match_mvps_matchPlayerId_matchId_fkey" FOREIGN KEY ("matchPlayerId", "matchId") REFERENCES "match_players"("id", "matchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "standings" ADD CONSTRAINT "standings_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "competitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "standings" ADD CONSTRAINT "standings_competitionClubId_competitionId_fkey" FOREIGN KEY ("competitionClubId", "competitionId") REFERENCES "competition_clubs"("id", "competitionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "standing_adjustments" ADD CONSTRAINT "standing_adjustments_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "competitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "standing_adjustments" ADD CONSTRAINT "standing_adjustments_competitionClubId_competitionId_fkey" FOREIGN KEY ("competitionClubId", "competitionId") REFERENCES "competition_clubs"("id", "competitionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "standing_adjustments" ADD CONSTRAINT "standing_adjustments_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "news" ADD CONSTRAINT "news_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_media" ADD CONSTRAINT "match_media_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_media" ADD CONSTRAINT "match_media_uploadedBy_fkey" FOREIGN KEY ("uploadedBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ==========================================
-- CUSTOM CHECK CONSTRAINTS
-- ==========================================

-- Tim kandang dan tandang harus berbeda
ALTER TABLE "matches"
  ADD CONSTRAINT "matches_different_home_away"
  CHECK ("homeCompetitionClubId" <> "awayCompetitionClubId");

-- Rentang usia kategori harus valid
ALTER TABLE "age_categories"
  ADD CONSTRAINT "age_categories_valid_age_range"
  CHECK ("minAge" <= "maxAge");

-- Skor pertandingan tidak boleh negatif
ALTER TABLE "matches"
  ADD CONSTRAINT "matches_nonnegative_scores"
  CHECK (
    ("homeScore" IS NULL OR "homeScore" >= 0)
    AND ("awayScore" IS NULL OR "awayScore" >= 0)
  );

-- Menit bermain tidak boleh negatif
ALTER TABLE "match_players"
  ADD CONSTRAINT "match_players_nonnegative_minutes"
  CHECK ("minutesPlayed" >= 0);

-- Menit kejadian pertandingan tidak boleh negatif
ALTER TABLE "match_events"
  ADD CONSTRAINT "match_events_nonnegative_time"
  CHECK ("minute" >= 0 AND "addedTime" >= 0);

-- Satu kepala pelatih aktif per klub
CREATE UNIQUE INDEX "coach_assignments_one_active_head_coach_per_club"
  ON "coach_assignments" ("clubId")
  WHERE "role" = 'HEAD_COACH'::"AssignmentRole"
    AND "endedAt" IS NULL;