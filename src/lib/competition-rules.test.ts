import assert from "node:assert/strict";
import test from "node:test";
import { CompetitionStatus, SeasonStatus } from "@/generated/prisma/enums";
import {
  getSeasonNameForPeriod,
  isCompetitionRegistrationOpen,
  isPlayerWithinAgeCategory,
} from "@/lib/competition-rules";

test("season label follows the calendar years of its date period", () => {
  assert.equal(getSeasonNameForPeriod("2026-01-01", "2026-12-31"), "2026");
  assert.equal(getSeasonNameForPeriod("2026-07-01", "2027-06-30"), "2026/2027");
  assert.equal(getSeasonNameForPeriod("2027-01-01", "2026-12-31"), null);
  assert.equal(getSeasonNameForPeriod("2026-02-30", "2026-12-31"), null);
});

test("registration is limited by status, season status, and Jakarta calendar dates", () => {
  const start = new Date("2026-12-07T00:00:00.000Z");
  const end = new Date("2026-12-10T00:00:00.000Z");
  const inside = new Date("2026-12-08T03:00:00.000Z");
  const before = new Date("2026-12-06T16:59:59.000Z");
  assert.equal(isCompetitionRegistrationOpen(CompetitionStatus.REGISTRATION, SeasonStatus.ACTIVE, start, end, inside), true);
  assert.equal(isCompetitionRegistrationOpen(CompetitionStatus.REGISTRATION, SeasonStatus.ACTIVE, start, end, before), false);
  assert.equal(isCompetitionRegistrationOpen(CompetitionStatus.ACTIVE, SeasonStatus.ACTIVE, start, end, inside), false);
  assert.equal(isCompetitionRegistrationOpen(CompetitionStatus.REGISTRATION, SeasonStatus.COMPLETED, start, end, inside), false);
});

test("player competition age includes both official category bounds", () => {
  const registrationDate = new Date("2026-07-10T03:00:00.000Z");
  assert.equal(isPlayerWithinAgeCategory(new Date("2014-07-10T00:00:00.000Z"), 12, 12, registrationDate), true);
  assert.equal(isPlayerWithinAgeCategory(new Date("2014-07-11T00:00:00.000Z"), 12, 12, registrationDate), false);
  assert.equal(isPlayerWithinAgeCategory(new Date("2013-07-10T00:00:00.000Z"), 12, 12, registrationDate), false);
});
