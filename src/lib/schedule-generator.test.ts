import assert from "node:assert/strict";
import test from "node:test";
import { generateDoubleRoundRobinFixtures } from "@/lib/schedule-generator";

test("double round robin for 4 clubs generates 12 unique home-away fixtures across 2 legs", () => {
  const clubs = ["c1", "c2", "c3", "c4"];
  const fixtures = generateDoubleRoundRobinFixtures(clubs);

  assert.equal(fixtures.length, 4 * 3); // N*(N-1) = 12
  const leg1 = fixtures.filter((f) => f.leg === 1);
  const leg2 = fixtures.filter((f) => f.leg === 2);
  assert.equal(leg1.length, 6);
  assert.equal(leg2.length, 6);

  // Every ordered pair (home, away) with home != away appears exactly once.
  const orderedPairs = new Set(fixtures.map((f) => `${f.homeCompetitionClubId}->${f.awayCompetitionClubId}`));
  assert.equal(orderedPairs.size, 12);
  for (const fixture of fixtures) {
    assert.notEqual(fixture.homeCompetitionClubId, fixture.awayCompetitionClubId);
  }
});

test("double round robin for odd club count (5 clubs) handles byes without duplicates", () => {
  const clubs = ["c1", "c2", "c3", "c4", "c5"];
  const fixtures = generateDoubleRoundRobinFixtures(clubs);

  assert.equal(fixtures.length, 5 * 4); // N*(N-1) = 20
  const orderedPairs = new Set(fixtures.map((f) => `${f.homeCompetitionClubId}->${f.awayCompetitionClubId}`));
  assert.equal(orderedPairs.size, 20);

  // No club plays twice in the same (leg, round).
  const byLegRound = new Map<string, Set<string>>();
  for (const f of fixtures) {
    const key = `${f.leg}-${f.round}`;
    const seen = byLegRound.get(key) ?? new Set<string>();
    assert.equal(seen.has(f.homeCompetitionClubId), false);
    assert.equal(seen.has(f.awayCompetitionClubId), false);
    seen.add(f.homeCompetitionClubId);
    seen.add(f.awayCompetitionClubId);
    byLegRound.set(key, seen);
  }
});

test("double round robin returns empty for fewer than 2 unique clubs", () => {
  assert.deepEqual(generateDoubleRoundRobinFixtures([]), []);
  assert.deepEqual(generateDoubleRoundRobinFixtures(["c1"]), []);
  assert.deepEqual(generateDoubleRoundRobinFixtures(["c1", "c1"]), []);
});
