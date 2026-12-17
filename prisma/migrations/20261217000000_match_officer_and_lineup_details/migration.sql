ALTER TABLE "matches"
ADD COLUMN "refereeName" TEXT;

ALTER TABLE "match_players"
ADD COLUMN "isCaptain" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "jerseyNumberSnapshot" INTEGER;
