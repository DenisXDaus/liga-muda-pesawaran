DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "coach_assignments"
        WHERE "endedAt" IS NULL
        GROUP BY "coachId"
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Cannot add one-active-assignment constraint: review Coaches with multiple non-ended assignments first.';
    END IF;
END $$;

CREATE UNIQUE INDEX "coach_assignments_one_active_per_coach_key"
ON "coach_assignments"("coachId")
WHERE "endedAt" IS NULL;
