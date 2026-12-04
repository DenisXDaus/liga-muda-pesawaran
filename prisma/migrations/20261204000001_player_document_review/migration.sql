CREATE TYPE "PlayerDocumentStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

ALTER TABLE "player_documents"
  ADD COLUMN "status" "PlayerDocumentStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "reviewNote" TEXT,
  ADD COLUMN "reviewedAt" TIMESTAMP(3),
  ADD COLUMN "reviewedBy" UUID,
  ADD COLUMN "coachCheckedAt" TIMESTAMP(3),
  ADD COLUMN "coachCheckedBy" UUID;

CREATE INDEX "player_documents_status_deletedAt_idx"
  ON "player_documents"("status", "deletedAt");

ALTER TABLE "player_documents"
  ADD CONSTRAINT "player_documents_reviewedBy_fkey"
  FOREIGN KEY ("reviewedBy") REFERENCES "users"("id")
  ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "player_documents_coachCheckedBy_fkey"
  FOREIGN KEY ("coachCheckedBy") REFERENCES "users"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
