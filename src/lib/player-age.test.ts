import assert from "node:assert/strict";
import test from "node:test";
import { getCoachPlayerCandidateScopes, playerMatchesCoachAgeScope } from "@/lib/coach-age-category-rules";
import { calculatePlayerAge } from "@/lib/player-age";

test("player age changes on the birthday in Jakarta, not at year change", () => {
  const birthDate = new Date("2014-12-07T00:00:00.000Z");
  assert.equal(calculatePlayerAge(birthDate, new Date("2026-12-06T16:59:59.000Z")), 11);
  assert.equal(calculatePlayerAge(birthDate, new Date("2026-12-06T17:00:00.000Z")), 12);
});

test("age category scope uses configured bounds and the assigned club", () => {
  const scopes = [{
    clubId: "club-a",
    ageCategories: [{ code: "U12", name: "Kelompok U-12", minAge: 10, maxAge: 12, isActive: true }],
  }];
  const player = { clubId: "club-a", birthDate: new Date("2014-12-07T00:00:00.000Z") };

  assert.equal(playerMatchesCoachAgeScope(player, scopes, new Date("2026-12-06T17:00:00.000Z")), true);
  assert.equal(playerMatchesCoachAgeScope({ ...player, clubId: "club-b" }, scopes, new Date("2026-12-06T17:00:00.000Z")), false);
  assert.equal(playerMatchesCoachAgeScope(player, scopes, new Date("2027-12-06T17:00:00.000Z")), false);
});

test("database candidate birth-year ranges include eligible players without defining age bounds", () => {
  const scopes = [{
    clubId: "club-a",
    ageCategories: [{ code: "U12", name: "Kelompok U12", minAge: 10, maxAge: 12, isActive: true }],
  }];
  const candidates = getCoachPlayerCandidateScopes(scopes, new Date("2026-12-06T17:00:00.000Z"));

  for (const birthDate of [
    new Date("2014-12-07T00:00:00.000Z"),
    new Date("2015-12-08T00:00:00.000Z"),
    new Date("2016-12-07T00:00:00.000Z"),
  ]) {
    assert.equal(
      candidates.some((candidate) =>
        candidate.clubId === "club-a" &&
        (!candidate.birthDate ||
          (birthDate >= candidate.birthDate.gte && birthDate < candidate.birthDate.lt)),
      ),
      true,
    );
  }
});

test("future birth dates do not produce a player age", () => {
  assert.equal(calculatePlayerAge(new Date("2027-01-01T00:00:00.000Z"), new Date("2026-12-06T17:00:00.000Z")), null);
});
