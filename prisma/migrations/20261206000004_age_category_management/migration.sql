ALTER TABLE "age_categories"
ADD COLUMN "code" TEXT;

ALTER TABLE "age_categories"
ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

CREATE UNIQUE INDEX "age_categories_code_key"
ON "age_categories"("code");
