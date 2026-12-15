ALTER TYPE "CompetitionPlayerStatus" ADD VALUE IF NOT EXISTS 'PENDING';
ALTER TYPE "CompetitionPlayerStatus" ADD VALUE IF NOT EXISTS 'APPROVED';
ALTER TYPE "CompetitionPlayerStatus" ADD VALUE IF NOT EXISTS 'REJECTED';

ALTER TABLE "competition_clubs"
ADD COLUMN "rejectionReason" TEXT,
ADD COLUMN "reviewedAt" TIMESTAMP(3),
ADD COLUMN "reviewedBy" UUID;

ALTER TABLE "competition_players"
ADD COLUMN "rejectionReason" TEXT,
ADD COLUMN "reviewedAt" TIMESTAMP(3),
ADD COLUMN "reviewedBy" UUID;
