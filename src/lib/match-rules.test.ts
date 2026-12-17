import assert from "node:assert/strict";
import test from "node:test";
import { MatchEventType, MatchStatus } from "@/generated/prisma/enums";
import {
  calculateMatchScore,
  canRefereeChangeLiveStatus,
  formatMatchMinute,
  isApprovedMatchStatus,
  isLiveMatchStatus,
  isMatchLineupEditableForAdmin,
  isMatchLineupEditableForCoach,
  isMatchScheduleEditable,
  isMissingMatchStatusEnumValueError,
  isMissingOfficerOrLineupColumnError,
  isPendingMatchMigrationError,
  isSubmittedMatchStatus,
  shouldPollMatchStatus,
  summarizeMatchEventStats,
  validateMatchEventRelationRules,
} from "@/lib/match-rules";

test("score is derived consistently from goals and own goals", () => {
  const score = calculateMatchScore([
    { eventType: MatchEventType.GOAL, clubId: "home" },
    { eventType: MatchEventType.PENALTY_GOAL, clubId: "away" },
    { eventType: MatchEventType.OWN_GOAL, clubId: "away" },
  ], "home", "away");
  assert.deepEqual(score, { homeScore: 2, awayScore: 1 });
});

test("match status helpers cover live, submitted, and approved states", () => {
  assert.equal(isLiveMatchStatus(MatchStatus.LIVE), true);
  assert.equal(isLiveMatchStatus(MatchStatus.HALFTIME), true);
  assert.equal(isSubmittedMatchStatus(MatchStatus.FINISHED_PENDING_REVIEW), true);
  assert.equal(isSubmittedMatchStatus(MatchStatus.PENDING_APPROVAL), true);
  assert.equal(isApprovedMatchStatus(MatchStatus.FINISHED), true);
  assert.equal(isApprovedMatchStatus(MatchStatus.APPROVED), true);
});

test("schedule, lineup, live transition, and polling guards enforce workflow rules", () => {
  assert.equal(isMatchScheduleEditable(MatchStatus.UPCOMING, null), true);
  assert.equal(isMatchScheduleEditable(MatchStatus.LIVE, null), false);
  assert.equal(isMatchScheduleEditable(MatchStatus.FINISHED_PENDING_REVIEW, new Date()), false);
  assert.equal(isMatchScheduleEditable(MatchStatus.FINISHED, new Date()), false);

  assert.equal(isMatchLineupEditableForCoach(MatchStatus.UPCOMING, null), true);
  assert.equal(isMatchLineupEditableForCoach(MatchStatus.LIVE, null), false);
  assert.equal(isMatchLineupEditableForAdmin(MatchStatus.LIVE, null), true);
  assert.equal(isMatchLineupEditableForAdmin(MatchStatus.FINISHED_PENDING_REVIEW, new Date()), false);

  assert.equal(canRefereeChangeLiveStatus(MatchStatus.UPCOMING, MatchStatus.LIVE, null), true);
  assert.equal(canRefereeChangeLiveStatus(MatchStatus.LIVE, MatchStatus.HALFTIME, null), true);
  assert.equal(canRefereeChangeLiveStatus(MatchStatus.HALFTIME, MatchStatus.LIVE, null), true);
  assert.equal(canRefereeChangeLiveStatus(MatchStatus.LIVE, MatchStatus.CANCELLED, null), false);
  assert.equal(canRefereeChangeLiveStatus(MatchStatus.HALFTIME, MatchStatus.LIVE, new Date()), false);

  assert.equal(shouldPollMatchStatus(MatchStatus.LIVE), true);
  assert.equal(shouldPollMatchStatus(MatchStatus.FINISHED), false);
  assert.equal(shouldPollMatchStatus(MatchStatus.CANCELLED), false);
});

test("event relation rules reject invalid assist and substitution combinations", () => {
  assert.equal(
    validateMatchEventRelationRules({
      eventType: MatchEventType.GOAL,
      playerMatchId: "p1",
      relatedPlayerMatchId: null,
      assistMatchPlayerId: "p2",
    }),
    null,
  );
  assert.ok(
    validateMatchEventRelationRules({
      eventType: MatchEventType.GOAL,
      playerMatchId: "p1",
      relatedPlayerMatchId: null,
      assistMatchPlayerId: "p1",
    }),
  );
  assert.ok(
    validateMatchEventRelationRules({
      eventType: MatchEventType.YELLOW_CARD,
      playerMatchId: "p1",
      relatedPlayerMatchId: null,
      assistMatchPlayerId: "p2",
    }),
  );
  assert.ok(
    validateMatchEventRelationRules({
      eventType: MatchEventType.SUBSTITUTION,
      playerMatchId: "p1",
      relatedPlayerMatchId: null,
      assistMatchPlayerId: null,
    }),
  );
  assert.ok(
    validateMatchEventRelationRules({
      eventType: MatchEventType.SUBSTITUTION,
      playerMatchId: "p1",
      relatedPlayerMatchId: "p1",
      assistMatchPlayerId: null,
    }),
  );
});

test("summarizes match event stats and formats minutes accurately", () => {
  const stats = summarizeMatchEventStats([
    { eventType: MatchEventType.GOAL, clubId: "home" },
    { eventType: MatchEventType.PENALTY_SCORED, clubId: "home" },
    { eventType: MatchEventType.YELLOW_CARD, clubId: "home" },
    { eventType: MatchEventType.RED_CARD, clubId: "away" },
    { eventType: MatchEventType.SUBSTITUTION, clubId: "away" },
  ], "home", "away");

  assert.equal(stats.home.goals, 2);
  assert.equal(stats.home.penaltiesScored, 1);
  assert.equal(stats.home.yellowCards, 1);
  assert.equal(stats.away.redCards, 1);
  assert.equal(stats.away.substitutions, 1);
  assert.equal(formatMatchMinute(45, 2), "45+2'");
  assert.equal(formatMatchMinute(12, 0), "12'");
});

test("detects PostgreSQL unmigrated MatchStatus enum errors specifically", () => {
  assert.equal(
    isMissingMatchStatusEnumValueError(
      new Error('Invalid input value: invalid input value for enum "MatchStatus": "UPCOMING"'),
    ),
    true,
  );
  assert.equal(isMissingMatchStatusEnumValueError(new Error("Connection terminated")), false);
  assert.equal(isMissingMatchStatusEnumValueError("invalid input value for enum \"MatchStatus\""), false);
});

test("detects pending match/referee migration errors across enums, columns, and tables", () => {
  assert.equal(
    isPendingMatchMigrationError(
      new Error('Invalid input value: invalid input value for enum "UserRole": "REFEREE"'),
    ),
    true,
  );
  assert.equal(isPendingMatchMigrationError({ code: "P2022" }), true);
  assert.equal(isPendingMatchMigrationError({ code: "P2021" }), true);
  assert.equal(
    isMissingOfficerOrLineupColumnError(
      new Error("Unknown field `refereeName` for select statement on model `matches`."),
    ),
    true,
  );
  assert.equal(
    isPendingMatchMigrationError(
      new Error("Unknown field `refereeName` for select statement on model `matches`."),
    ),
    true,
  );
  assert.equal(isPendingMatchMigrationError(new Error("Connection refused")), false);
});
