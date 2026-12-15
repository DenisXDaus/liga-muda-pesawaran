import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import {
  isAssignableAgeCategory,
  normalizeCoachAgeCategory,
  type CoachAgeCategoryCode,
  type CoachAssignmentAgeScope,
  playerMatchesCoachAgeScope,
} from "@/lib/coach-age-category-rules";

export {
  getPlayerCoachAgeCategoryNames,
  normalizeCoachAgeCategory,
  playerMatchesCoachAgeScope,
} from "@/lib/coach-age-category-rules";
export type { CoachAgeCategoryCode, CoachAssignmentAgeScope } from "@/lib/coach-age-category-rules";

type CoachScopeClient = Pick<
  Prisma.TransactionClient,
  "age_categories" | "coach_assignments"
>;

export type AssignableAgeCategory = {
  id: string;
  name: string;
  code: CoachAgeCategoryCode;
  minAge: number;
  maxAge: number;
  isActive: boolean;
};

export async function getAssignableAgeCategories(db: CoachScopeClient): Promise<AssignableAgeCategory[]> {
  const categories = await db.age_categories.findMany({
    where: { isActive: true },
    orderBy: { minAge: "asc" },
    select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true },
  });
  const known = categories.flatMap((category) => {
    const code = normalizeCoachAgeCategory(category.code);
    return isAssignableAgeCategory(category) && code
      ? [{ ...category, code }]
      : [];
  });
  const counts = new Map<string, number>();
  for (const category of known) counts.set(category.code, (counts.get(category.code) ?? 0) + 1);

  return known
    .filter((category) => counts.get(category.code) === 1)
    .sort((left, right) => left.minAge - right.minAge || left.code.localeCompare(right.code, "id"));
}

export async function getActiveCoachAgeScopes(
  db: CoachScopeClient,
  coachUserId: string,
): Promise<CoachAssignmentAgeScope[]> {
  const assignments = await db.coach_assignments.findMany({
    where: { endedAt: null, coach: { userId: coachUserId } },
    select: {
      clubId: true,
      club: { select: { isActive: true } },
      ageCategories: {
        select: {
          ageCategory: { select: { id: true, code: true, name: true, minAge: true, maxAge: true, isActive: true } },
        },
      },
    },
  });

  if (assignments.length !== 1 || !assignments[0].club.isActive) return [];

  return assignments.map((assignment) => ({
    clubId: assignment.clubId,
    ageCategories: assignment.ageCategories.map(({ ageCategory }) => ageCategory),
  }));
}

export async function canCoachManagePlayer(
  db: CoachScopeClient,
  coachUserId: string,
  player: { clubId: string; birthDate: Date },
  currentDate = new Date(),
) {
  const scopes = await getActiveCoachAgeScopes(db, coachUserId);
  return playerMatchesCoachAgeScope(player, scopes, currentDate);
}
