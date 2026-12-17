import assert from "node:assert/strict";
import test from "node:test";
import {
  detectScheduleConflicts,
  generateAutoMatchCode,
  generateDoubleRoundRobinFixtures,
} from "@/lib/schedule-generator";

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

test("generateAutoMatchCode creates structured readable match codes", () => {
  assert.equal(
    generateAutoMatchCode({
      categoryCodeOrName: "U15",
      seasonYear: 2026,
      leg: 1,
      round: 2,
      sequence: 5,
    }),
    "U1526-L1R2-05",
  );
  assert.equal(
    generateAutoMatchCode({
      categoryCodeOrName: "U-12",
      seasonYear: 2026,
      leg: 2,
      round: null,
      sequence: 12,
    }),
    "U1226-L2M-12",
  );
});

test("detectScheduleConflicts flags club conflict within 2 hours and allows >= 2 hours", () => {
  const existing = [
    {
      id: "m1",
      homeCompetitionClubId: "c1",
      awayCompetitionClubId: "c2",
      kickoffAt: new Date("2026-08-10T08:00:00+07:00"),
      refereeId: "ref-1",
      refereeName: "Budi",
    },
  ];

  // 90 minutes later with club c1 -> CLUB_CONFLICT
  const conflict = detectScheduleConflicts(
    {
      homeCompetitionClubId: "c1",
      awayCompetitionClubId: "c3",
      kickoffAt: new Date("2026-08-10T09:30:00+07:00"),
      refereeId: "ref-2",
      refereeName: "Andi",
    },
    existing,
  );
  assert.equal(conflict.some((c) => c.type === "CLUB_CONFLICT"), true);

  // Exactly 2 hours later -> allowed
  const noConflict = detectScheduleConflicts(
    {
      homeCompetitionClubId: "c1",
      awayCompetitionClubId: "c3",
      kickoffAt: new Date("2026-08-10T10:00:00+07:00"),
      refereeId: "ref-2",
      refereeName: "Andi",
    },
    existing,
  );
  assert.equal(noConflict.length, 0);
});

test("detectScheduleConflicts distinguishes shared REFEREE account with different operational officer names", () => {
  const existing = [
    {
      id: "m1",
      homeCompetitionClubId: "c1",
      awayCompetitionClubId: "c2",
      kickoffAt: new Date("2026-08-10T08:00:00+07:00"),
      refereeId: "shared-ref-account",
      refereeName: "Petugas A",
    },
  ];

  // Same shared login account, DIFFERENT operational officer name -> allowed
  const differentOfficer = detectScheduleConflicts(
    {
      homeCompetitionClubId: "c3",
      awayCompetitionClubId: "c4",
      kickoffAt: new Date("2026-08-10T08:30:00+07:00"),
      refereeId: "shared-ref-account",
      refereeName: "Petugas B",
    },
    existing,
  );
  assert.equal(differentOfficer.length, 0);

  // Same operational officer name -> REFEREE_CONFLICT
  const sameOfficer = detectScheduleConflicts(
    {
      homeCompetitionClubId: "c3",
      awayCompetitionClubId: "c4",
      kickoffAt: new Date("2026-08-10T08:30:00+07:00"),
      refereeId: "shared-ref-account",
      refereeName: "petugas a",
    },
    existing,
  );
  assert.equal(sameOfficer.some((c) => c.type === "REFEREE_CONFLICT"), true);

  // Editing the same match ID ignores itself
  const selfUpdate = detectScheduleConflicts(
    {
      id: "m1",
      homeCompetitionClubId: "c1",
      awayCompetitionClubId: "c2",
      kickoffAt: new Date("2026-08-10T08:15:00+07:00"),
      refereeId: "shared-ref-account",
      refereeName: "Petugas A",
    },
    existing,
  );
  assert.equal(selfUpdate.length, 0);
});
