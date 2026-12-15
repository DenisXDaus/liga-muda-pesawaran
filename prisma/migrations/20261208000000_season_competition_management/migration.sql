CREATE TYPE "MatchSystem" AS ENUM ('DOUBLE_ROUND_ROBIN');

ALTER TABLE "competitions"
ADD COLUMN "description" TEXT,
ADD COLUMN "matchSystem" "MatchSystem" NOT NULL DEFAULT 'DOUBLE_ROUND_ROBIN',
ADD COLUMN "registrationStartAt" DATE,
ADD COLUMN "registrationEndAt" DATE;

ALTER TABLE "competition_clubs"
DROP CONSTRAINT "competition_clubs_competitionId_fkey",
ADD CONSTRAINT "competition_clubs_competitionId_fkey"
FOREIGN KEY ("competitionId") REFERENCES "competitions"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "competition_players"
DROP CONSTRAINT "competition_players_competitionId_seasonId_fkey",
ADD CONSTRAINT "competition_players_competitionId_seasonId_fkey"
FOREIGN KEY ("competitionId", "seasonId") REFERENCES "competitions"("id", "seasonId")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "competition_players"
DROP CONSTRAINT "competition_players_competitionClubId_competitionId_clubId_fkey",
ADD CONSTRAINT "competition_players_competitionClubId_competitionId_clubId_fkey"
FOREIGN KEY ("competitionClubId", "competitionId", "clubId")
REFERENCES "competition_clubs"("id", "competitionId", "clubId")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "matches"
DROP CONSTRAINT "matches_competitionId_fkey",
ADD CONSTRAINT "matches_competitionId_fkey"
FOREIGN KEY ("competitionId") REFERENCES "competitions"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "standings"
DROP CONSTRAINT "standings_competitionId_fkey",
ADD CONSTRAINT "standings_competitionId_fkey"
FOREIGN KEY ("competitionId") REFERENCES "competitions"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "standings"
DROP CONSTRAINT "standings_competitionClubId_competitionId_fkey",
ADD CONSTRAINT "standings_competitionClubId_competitionId_fkey"
FOREIGN KEY ("competitionClubId", "competitionId")
REFERENCES "competition_clubs"("id", "competitionId")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "standing_adjustments"
DROP CONSTRAINT "standing_adjustments_competitionId_fkey",
ADD CONSTRAINT "standing_adjustments_competitionId_fkey"
FOREIGN KEY ("competitionId") REFERENCES "competitions"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "standing_adjustments"
DROP CONSTRAINT "standing_adjustments_competitionClubId_competitionId_fkey",
ADD CONSTRAINT "standing_adjustments_competitionClubId_competitionId_fkey"
FOREIGN KEY ("competitionClubId", "competitionId")
REFERENCES "competition_clubs"("id", "competitionId")
ON DELETE RESTRICT ON UPDATE CASCADE;
