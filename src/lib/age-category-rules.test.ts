import assert from "node:assert/strict";
import test from "node:test";
import {
  isAssignableAgeCategory,
  isValidAgeRange,
  getCoachPlayerCandidateScopes,
  playerMatchesCoachAgeScope,
} from "@/lib/coach-age-category-rules";
import { ageCategorySchema } from "@/lib/validations/age-category";

test("age category form normalizes codes and accepts valid integer ranges", () => {
  const parsed = ageCategorySchema.safeParse({
    name: "Kelompok U12",
    code: "u12",
    minAge: "10",
    maxAge: "12",
  });

  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.code, "U12");
    assert.equal(parsed.data.minAge, 10);
    assert.equal(parsed.data.maxAge, 12);
  }
});

test("age category form rejects reversed, fractional, and malformed values", () => {
  const base = { name: "Kelompok U12", code: "U12", minAge: "10", maxAge: "12" };

  assert.equal(ageCategorySchema.safeParse({ ...base, minAge: "13" }).success, false);
  assert.equal(ageCategorySchema.safeParse({ ...base, minAge: "10.5" }).success, false);
  assert.equal(ageCategorySchema.safeParse({ ...base, code: "U-12" }).success, false);
  assert.equal(ageCategorySchema.safeParse({ ...base, maxAge: "" }).success, false);
});

test("only active categories with a valid code and age range are assignable", () => {
  const category = { code: "U12", minAge: 10, maxAge: 12, isActive: true };

  assert.equal(isAssignableAgeCategory(category), true);
  assert.equal(isAssignableAgeCategory({ ...category, isActive: false }), false);
  assert.equal(isAssignableAgeCategory({ ...category, code: null }), false);
  assert.equal(isAssignableAgeCategory({ ...category, code: "U-12" }), false);
  assert.equal(isAssignableAgeCategory({ ...category, minAge: 13 }), false);
  assert.equal(isValidAgeRange(-1, 12), false);
  assert.equal(isValidAgeRange(10.5, 12), false);
});

test("coach age scope includes both configured age boundaries and excludes adjacent ages", () => {
  const scopes = [{
    clubId: "club-a",
    ageCategories: [{ code: "U12", name: "Kelompok U12", minAge: 10, maxAge: 12, isActive: true }],
  }];
  const today = new Date("2026-12-06T17:00:00.000Z");

  assert.equal(playerMatchesCoachAgeScope({ clubId: "club-a", birthDate: new Date("2015-12-08T00:00:00.000Z") }, scopes, today), true);
  assert.equal(playerMatchesCoachAgeScope({ clubId: "club-a", birthDate: new Date("2014-12-07T00:00:00.000Z") }, scopes, today), true);
  assert.equal(playerMatchesCoachAgeScope({ clubId: "club-a", birthDate: new Date("2016-12-08T00:00:00.000Z") }, scopes, today), false);
  assert.equal(playerMatchesCoachAgeScope({ clubId: "club-a", birthDate: new Date("2013-12-06T00:00:00.000Z") }, scopes, today), false);
});

test("assignments without an active valid category fail closed", () => {
  const player = { clubId: "club-a", birthDate: new Date("2014-12-07T00:00:00.000Z") };
  const noCategory = [{ clubId: "club-a", ageCategories: [] }];
  const inactiveCategory = [{
    clubId: "club-a",
    ageCategories: [{ code: "U12", name: "Kelompok U12", minAge: 10, maxAge: 12, isActive: false }],
  }];

  assert.equal(playerMatchesCoachAgeScope(player, noCategory, new Date("2026-12-06T17:00:00.000Z")), false);
  assert.equal(playerMatchesCoachAgeScope(player, inactiveCategory, new Date("2026-12-06T17:00:00.000Z")), false);
  assert.deepEqual(getCoachPlayerCandidateScopes(inactiveCategory, new Date("2026-12-06T17:00:00.000Z")), []);
});
