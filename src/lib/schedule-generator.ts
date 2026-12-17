export type GeneratedFixture = {
  round: number;
  leg: 1 | 2;
  homeCompetitionClubId: string;
  awayCompetitionClubId: string;
  matchNumberInRound: number;
};

export type SchedulableMatchSlot = {
  id?: string;
  homeCompetitionClubId: string;
  awayCompetitionClubId: string;
  kickoffAt: Date;
  refereeId?: string | null;
  refereeName?: string | null;
};

export type ScheduleConflict = {
  type: "CLUB_CONFLICT" | "REFEREE_CONFLICT";
  message: string;
};

export const SCHEDULE_CONFLICT_WINDOW_MS = 120 * 60 * 1000; // 2 hours

/**
 * Generates a balanced home-away double round-robin schedule using the circle method.
 * - Each pair of clubs plays twice: once at home (leg 1) and once away (leg 2).
 * - If the club count is odd, a bye slot is used so every club gets 1 bye per leg.
 * - Produces pairs only; dates, times, and venues remain under Admin control.
 */
export function generateDoubleRoundRobinFixtures(clubEntryIds: string[]): GeneratedFixture[] {
  const uniqueClubIds = [...new Set(clubEntryIds)];
  if (uniqueClubIds.length < 2) return [];

  const teams: Array<string | null> = [...uniqueClubIds];
  if (teams.length % 2 === 1) {
    teams.push(null);
  }

  const totalTeams = teams.length;
  const roundsPerLeg = totalTeams - 1;
  const half = totalTeams / 2;
  const rotating = teams.slice(1);
  const leg1: GeneratedFixture[] = [];

  for (let roundIndex = 0; roundIndex < roundsPerLeg; roundIndex++) {
    const roundNumber = roundIndex + 1;
    const roundTeams = [teams[0], ...rotating];
    let matchNumber = 1;

    for (let slot = 0; slot < half; slot++) {
      const first = roundTeams[slot];
      const second = roundTeams[totalTeams - 1 - slot];
      if (!first || !second) continue;

      const swapHome = (roundIndex + slot) % 2 === 1;
      const homeCompetitionClubId = swapHome ? second : first;
      const awayCompetitionClubId = swapHome ? first : second;

      leg1.push({
        round: roundNumber,
        leg: 1,
        homeCompetitionClubId,
        awayCompetitionClubId,
        matchNumberInRound: matchNumber++,
      });
    }

    const last = rotating.pop();
    if (last !== undefined) {
      rotating.unshift(last);
    }
  }

  const leg2: GeneratedFixture[] = leg1.map((fixture) => ({
    round: fixture.round,
    leg: 2,
    homeCompetitionClubId: fixture.awayCompetitionClubId,
    awayCompetitionClubId: fixture.homeCompetitionClubId,
    matchNumberInRound: fixture.matchNumberInRound,
  }));

  return [...leg1, ...leg2];
}

export function generateAutoMatchCode(input: {
  categoryCodeOrName: string;
  seasonYear: number;
  leg: number;
  round: number | null;
  sequence: number;
}) {
  const prefix = input.categoryCodeOrName
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase()
    .slice(0, 8) || "LMP";
  const yearSuffix = String(input.seasonYear).slice(-2);
  const roundPart = input.round ? `R${input.round}` : "M";
  const seqPart = String(input.sequence).padStart(2, "0");
  return `${prefix}${yearSuffix}-L${input.leg}${roundPart}-${seqPart}`;
}

export function detectScheduleConflicts(
  candidate: SchedulableMatchSlot,
  existingSlots: SchedulableMatchSlot[],
  windowMs = SCHEDULE_CONFLICT_WINDOW_MS,
): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];
  const candidateTime = candidate.kickoffAt.getTime();
  if (Number.isNaN(candidateTime)) return conflicts;

  const candidateClubs = new Set([candidate.homeCompetitionClubId, candidate.awayCompetitionClubId]);
  const candidateOfficer = candidate.refereeName?.trim().toLowerCase() || "";

  for (const existing of existingSlots) {
    if (candidate.id && existing.id && candidate.id === existing.id) continue;
    const existingTime = existing.kickoffAt.getTime();
    if (Number.isNaN(existingTime)) continue;
    if (Math.abs(candidateTime - existingTime) >= windowMs) continue;

    if (
      candidateClubs.has(existing.homeCompetitionClubId) ||
      candidateClubs.has(existing.awayCompetitionClubId)
    ) {
      conflicts.push({
        type: "CLUB_CONFLICT",
        message: "Salah satu klub sudah memiliki jadwal pertandingan pada rentang waktu yang berdekatan (< 2 jam).",
      });
      break;
    }
  }

  for (const existing of existingSlots) {
    if (candidate.id && existing.id && candidate.id === existing.id) continue;
    const existingTime = existing.kickoffAt.getTime();
    if (Number.isNaN(existingTime)) continue;
    if (Math.abs(candidateTime - existingTime) >= windowMs) continue;

    const existingOfficer = existing.refereeName?.trim().toLowerCase() || "";
    const sameOfficerName = Boolean(candidateOfficer && existingOfficer && candidateOfficer === existingOfficer);
    const sameDedicatedRefereeAccount =
      Boolean(candidate.refereeId && existing.refereeId && candidate.refereeId === existing.refereeId) &&
      (!candidateOfficer || !existingOfficer || candidateOfficer === existingOfficer);

    if (sameOfficerName || sameDedicatedRefereeAccount) {
      conflicts.push({
        type: "REFEREE_CONFLICT",
        message: "Petugas Wasit yang sama sudah dijadwalkan pada pertandingan lain di waktu yang berdekatan (< 2 jam).",
      });
      break;
    }
  }

  return conflicts;
}
