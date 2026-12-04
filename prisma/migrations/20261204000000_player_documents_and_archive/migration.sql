CREATE TYPE "PlayerDocumentType" AS ENUM (
  'DIPLOMA',
  'REPORT_CARD',
  'BIRTH_CERTIFICATE',
  'FAMILY_CARD',
  'NIS_SUPPORT'
);

ALTER TABLE "player_profiles"
  ADD COLUMN "nis" TEXT,
  ADD COLUMN "nisn" TEXT,
  ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "player_documents" (
  "id" UUID NOT NULL,
  "playerId" UUID NOT NULL,
  "type" "PlayerDocumentType" NOT NULL,
  "storageKey" TEXT NOT NULL,
  "contentType" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "uploadedBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "player_documents_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "player_documents_storageKey_key"
  ON "player_documents"("storageKey");

CREATE INDEX "player_documents_playerId_type_deletedAt_createdAt_idx"
  ON "player_documents"("playerId", "type", "deletedAt", "createdAt");

ALTER TABLE "player_documents"
  ADD CONSTRAINT "player_documents_playerId_fkey"
  FOREIGN KEY ("playerId") REFERENCES "player_profiles"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "player_documents"
  ADD CONSTRAINT "player_documents_uploadedBy_fkey"
  FOREIGN KEY ("uploadedBy") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
