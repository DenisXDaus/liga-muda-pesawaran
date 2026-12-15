import { CompetitionStatus, SeasonStatus } from "@/generated/prisma/enums";
import { calculatePlayerAge } from "@/lib/player-age";

export function isDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function getSeasonNameForPeriod(startDate: string, endDate: string) {
  if (!isDateOnly(startDate) || !isDateOnly(endDate) || startDate > endDate) return null;
  const startYear = startDate.slice(0, 4);
  const endYear = endDate.slice(0, 4);
  return startYear === endYear ? startYear : `${startYear}/${endYear}`;
}

export function isCompetitionRegistrationOpen(
  status: CompetitionStatus,
  seasonStatus: SeasonStatus,
  registrationStartAt: Date | null,
  registrationEndAt: Date | null,
  now = new Date(),
) {
  if (
    status !== CompetitionStatus.REGISTRATION ||
    (seasonStatus !== SeasonStatus.PLANNED && seasonStatus !== SeasonStatus.ACTIVE) ||
    Number.isNaN(now.getTime())
  ) return false;

  const todayParts = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Jakarta",
    year: "numeric",
  }).formatToParts(now);
  const date = Object.fromEntries(todayParts.map(({ type, value }) => [type, value]));
  const today = `${date.year}-${date.month}-${date.day}`;
  const start = registrationStartAt?.toISOString().slice(0, 10);
  const end = registrationEndAt?.toISOString().slice(0, 10);
  return (!start || today >= start) && (!end || today <= end);
}

export function getPlayerAgeForCompetition(birthDate: Date, now = new Date()) {
  return calculatePlayerAge(birthDate, now);
}

export function isPlayerWithinAgeCategory(
  birthDate: Date,
  minAge: number,
  maxAge: number,
  now = new Date(),
) {
  const age = getPlayerAgeForCompetition(birthDate, now);
  return age !== null && age >= minAge && age <= maxAge;
}
