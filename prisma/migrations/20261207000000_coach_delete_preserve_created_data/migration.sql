ALTER TABLE "player_documents"
  DROP CONSTRAINT "player_documents_uploadedBy_fkey",
  ALTER COLUMN "uploadedBy" DROP NOT NULL,
  ADD CONSTRAINT "player_documents_uploadedBy_fkey"
    FOREIGN KEY ("uploadedBy") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "player_invitations"
  DROP CONSTRAINT "player_invitations_createdBy_fkey",
  ALTER COLUMN "createdBy" DROP NOT NULL,
  ADD CONSTRAINT "player_invitations_createdBy_fkey"
    FOREIGN KEY ("createdBy") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "news"
  DROP CONSTRAINT "news_authorId_fkey",
  ALTER COLUMN "authorId" DROP NOT NULL,
  ADD CONSTRAINT "news_authorId_fkey"
    FOREIGN KEY ("authorId") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "match_media"
  DROP CONSTRAINT "match_media_uploadedBy_fkey",
  ALTER COLUMN "uploadedBy" DROP NOT NULL,
  ADD CONSTRAINT "match_media_uploadedBy_fkey"
    FOREIGN KEY ("uploadedBy") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "standing_adjustments"
  DROP CONSTRAINT "standing_adjustments_createdBy_fkey",
  ALTER COLUMN "createdBy" DROP NOT NULL,
  ADD CONSTRAINT "standing_adjustments_createdBy_fkey"
    FOREIGN KEY ("createdBy") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
