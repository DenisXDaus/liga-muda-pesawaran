ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'REFEREE';

ALTER TYPE "MatchStatus" ADD VALUE IF NOT EXISTS 'UPCOMING';
ALTER TYPE "MatchStatus" ADD VALUE IF NOT EXISTS 'LIVE';
ALTER TYPE "MatchStatus" ADD VALUE IF NOT EXISTS 'HALFTIME';
ALTER TYPE "MatchStatus" ADD VALUE IF NOT EXISTS 'FINISHED_PENDING_REVIEW';
ALTER TYPE "MatchStatus" ADD VALUE IF NOT EXISTS 'FINISHED';

ALTER TYPE "MatchEventType" ADD VALUE IF NOT EXISTS 'PENALTY_GOAL';

ALTER TABLE "matches"
ADD COLUMN "code" TEXT,
ADD COLUMN "refereeId" UUID,
ADD COLUMN "resultSubmittedAt" TIMESTAMP(3),
ADD COLUMN "resultSubmittedBy" UUID,
ADD COLUMN "correctionReason" TEXT,
ADD COLUMN "correctedAt" TIMESTAMP(3),
ADD COLUMN "correctedBy" UUID;

CREATE UNIQUE INDEX "matches_code_key" ON "matches"("code");
CREATE INDEX "matches_refereeId_kickoffAt_idx" ON "matches"("refereeId", "kickoffAt");

ALTER TABLE "matches"
ADD CONSTRAINT "matches_refereeId_fkey"
FOREIGN KEY ("refereeId") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE,
ADD CONSTRAINT "matches_resultSubmittedBy_fkey"
FOREIGN KEY ("resultSubmittedBy") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE,
ADD CONSTRAINT "matches_correctedBy_fkey"
FOREIGN KEY ("correctedBy") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "match_events"
ADD COLUMN "clubId" UUID,
ADD COLUMN "recordedBy" UUID,
ADD COLUMN "updatedBy" UUID,
ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "deletedAt" TIMESTAMP(3);

CREATE INDEX "match_events_matchId_deletedAt_minute_idx" ON "match_events"("matchId", "deletedAt", "minute");

ALTER TABLE "match_events"
ADD CONSTRAINT "match_events_clubId_fkey"
FOREIGN KEY ("clubId") REFERENCES "clubs"("id")
ON DELETE RESTRICT ON UPDATE CASCADE,
ADD CONSTRAINT "match_events_recordedBy_fkey"
FOREIGN KEY ("recordedBy") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE,
ADD CONSTRAINT "match_events_updatedBy_fkey"
FOREIGN KEY ("updatedBy") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "match_result_submissions" (
  "id" UUID NOT NULL,
  "matchId" UUID NOT NULL,
  "submittedBy" UUID NOT NULL,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "homeScore" INTEGER NOT NULL,
  "awayScore" INTEGER NOT NULL,
  "correctionReason" TEXT,
  "correctedAt" TIMESTAMP(3),
  "correctedBy" UUID,
  "correctedHomeScore" INTEGER,
  "correctedAwayScore" INTEGER,
  CONSTRAINT "match_result_submissions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "match_result_submissions_matchId_key" ON "match_result_submissions"("matchId");
CREATE INDEX "match_result_submissions_submittedBy_submittedAt_idx" ON "match_result_submissions"("submittedBy", "submittedAt");
CREATE INDEX "match_result_submissions_correctedBy_correctedAt_idx" ON "match_result_submissions"("correctedBy", "correctedAt");

ALTER TABLE "match_result_submissions"
ADD CONSTRAINT "match_result_submissions_matchId_fkey"
FOREIGN KEY ("matchId") REFERENCES "matches"("id")
ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "match_result_submissions_submittedBy_fkey"
FOREIGN KEY ("submittedBy") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE,
ADD CONSTRAINT "match_result_submissions_correctedBy_fkey"
FOREIGN KEY ("correctedBy") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
