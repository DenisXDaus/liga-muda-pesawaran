import assert from "node:assert/strict";
import test from "node:test";
import {
  evaluateClubCompetitionReadiness,
  evaluateClubReadinessFromCount,
  MIN_CLUB_ACTIVE_PLAYERS,
} from "@/lib/club-readiness";

test("club with 0 active players is not eligible and needs 11 more", () => {
  const result = evaluateClubCompetitionReadiness("club-a", []);
  assert.equal(result.activePlayerCount, 0);
  assert.equal(result.minRequired, MIN_CLUB_ACTIVE_PLAYERS);
  assert.equal(result.eligible, false);
  assert.equal(result.missingCount, 11);
  assert.equal(result.label, "Belum memenuhi");
});

test("club with 10 active players is not eligible and needs 1 more", () => {
  const players = Array.from({ length: 10 }, (_, idx) => ({
    id: `p-${idx + 1}`,
    clubId: "club-a",
    isActive: true,
  }));
  const result = evaluateClubCompetitionReadiness("club-a", players);
  assert.equal(result.activePlayerCount, 10);
  assert.equal(result.eligible, false);
  assert.equal(result.missingCount, 1);
  assert.equal(result.label, "Belum memenuhi");
});

test("club with exactly 11 active players is eligible", () => {
  const players = Array.from({ length: 11 }, (_, idx) => ({
    id: `p-${idx + 1}`,
    clubId: "club-a",
    isActive: true,
  }));
  const result = evaluateClubCompetitionReadiness("club-a", players);
  assert.equal(result.activePlayerCount, 11);
  assert.equal(result.eligible, true);
  assert.equal(result.missingCount, 0);
  assert.equal(result.label, "Memenuhi");
});

test("club with more than 11 active players is eligible", () => {
  const result = evaluateClubReadinessFromCount(18);
  assert.equal(result.activePlayerCount, 18);
  assert.equal(result.eligible, true);
  assert.equal(result.missingCount, 0);
  assert.equal(result.label, "Memenuhi");
});

test("inactive/archived players, other clubs, and duplicate player IDs are excluded", () => {
  const players = [
    // 10 valid active players for club-a
    ...Array.from({ length: 10 }, (_, idx) => ({
      id: `p-${idx + 1}`,
      clubId: "club-a",
      isActive: true,
    })),
    // duplicate ID of an existing active player
    { id: "p-1", clubId: "club-a", isActive: true },
    // inactive / archived players in club-a (must not count)
    { id: "p-archived-1", clubId: "club-a", isActive: false },
    { id: "p-archived-2", clubId: "club-a", isActive: false },
    // active players from another club (must not count)
    { id: "p-other-1", clubId: "club-b", isActive: true },
    { id: "p-other-2", clubId: "club-b", isActive: true },
  ];

  const result = evaluateClubCompetitionReadiness("club-a", players);
  assert.equal(result.activePlayerCount, 10);
  assert.equal(result.eligible, false);
  assert.equal(result.missingCount, 1);
});

test("evaluateClubReadinessFromCount handles negative or non-integer counts safely", () => {
  assert.equal(evaluateClubReadinessFromCount(-5).activePlayerCount, 0);
  assert.equal(evaluateClubReadinessFromCount(Number.NaN).eligible, false);
});
