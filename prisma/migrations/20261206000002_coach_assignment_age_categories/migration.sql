CREATE TABLE "coach_assignment_age_categories" (
    "assignmentId" UUID NOT NULL,
    "ageCategoryId" UUID NOT NULL,

    CONSTRAINT "coach_assignment_age_categories_pkey" PRIMARY KEY ("assignmentId", "ageCategoryId")
);

CREATE INDEX "coach_assignment_age_categories_ageCategoryId_idx"
ON "coach_assignment_age_categories"("ageCategoryId");

ALTER TABLE "coach_assignment_age_categories"
ADD CONSTRAINT "coach_assignment_age_categories_assignmentId_fkey"
FOREIGN KEY ("assignmentId") REFERENCES "coach_assignments"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "coach_assignment_age_categories"
ADD CONSTRAINT "coach_assignment_age_categories_ageCategoryId_fkey"
FOREIGN KEY ("ageCategoryId") REFERENCES "age_categories"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
