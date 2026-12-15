import { calculatePlayerAge } from "@/lib/player-age";

export const coachAgeCategoryCodes = ["U10", "U12", "U13", "U15"] as const;
export type CoachAgeCategoryCode = string;

export type CoachAssignmentAgeScope = {
  clubId: string;
  ageCategories: {
    id?: string;
    code: string | null;
    name: string;
    minAge: number;
    maxAge: number;
    isActive: boolean;
  }[];
};

export type CoachPlayerCandidateScope = {
  clubId: string;
  birthDate?: { gte: Date; lt: Date };
};

export function normalizeCoachAgeCategory(code: string | null | undefined): CoachAgeCategoryCode | null {
  const normalized = code?.trim().toUpperCase() ?? "";
  return /^[A-Z][A-Z0-9]{0,19}$/.test(normalized) ? normalized : null;
}

export function isValidAgeRange(minAge: number, maxAge: number) {
  return Number.isSafeInteger(minAge) &&
    Number.isSafeInteger(maxAge) &&
    minAge >= 0 &&
    maxAge >= minAge &&
    maxAge <= 2_147_483_647;
}

export function isAssignableAgeCategory<T extends {
  code: string | null;
  minAge: number;
  maxAge: number;
  isActive: boolean;
}>(category: T): category is T & { code: string } {
  return category.isActive &&
    normalizeCoachAgeCategory(category.code) !== null &&
    isValidAgeRange(category.minAge, category.maxAge);
}

export function getCoachPlayerCandidateScopes(
  scopes: CoachAssignmentAgeScope[],
  currentDate = new Date(),
): CoachPlayerCandidateScope[] {
  if (Number.isNaN(currentDate.getTime())) return [];

  const yearPart = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
  }).formatToParts(currentDate).find(({ type }) => type === "year");
  const currentYear = Number(yearPart?.value);
  if (!Number.isInteger(currentYear)) return [];

  const candidates = new Map<string, CoachPlayerCandidateScope>();
  for (const scope of scopes) {
    for (const category of scope.ageCategories) {
      if (
        !isAssignableAgeCategory(category)
      ) {
        continue;
      }

      const startYear = currentYear - category.maxAge - 1;
      const endYear = currentYear - category.minAge + 1;
      const start = new Date(0);
      start.setUTCFullYear(startYear, 0, 1);
      start.setUTCHours(0, 0, 0, 0);
      const end = new Date(0);
      end.setUTCFullYear(endYear, 0, 1);
      end.setUTCHours(0, 0, 0, 0);
      const birthDate =
        Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())
          ? undefined
          : { gte: start, lt: end };
      const key = `${scope.clubId}:${birthDate ? `${startYear}:${endYear}` : "*"}`;
      candidates.set(key, { clubId: scope.clubId, ...(birthDate ? { birthDate } : {}) });
    }
  }

  return [...candidates.values()];
}

export function playerMatchesCoachAgeScope(
  player: { clubId: string; birthDate: Date },
  scopes: CoachAssignmentAgeScope[],
  currentDate = new Date(),
) {
  return getPlayerCoachAgeCategoryNames(player, scopes, currentDate).length > 0;
}

export function getPlayerCoachAgeCategoryNames(
  player: { clubId: string; birthDate: Date },
  scopes: CoachAssignmentAgeScope[],
  currentDate = new Date(),
) {
  const age = calculatePlayerAge(player.birthDate, currentDate);
  if (age === null) return [];

  return [...new Set(scopes
    .filter((scope) => scope.clubId === player.clubId)
    .flatMap((scope) => scope.ageCategories
      .filter((category) =>
        isAssignableAgeCategory(category) &&
        age >= category.minAge &&
        age <= category.maxAge,
      )
      .map((category) => category.name),
    ))];
}
