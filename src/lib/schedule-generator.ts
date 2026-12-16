export type GeneratedFixture = {
  round: number;
  leg: 1 | 2;
  homeCompetitionClubId: string;
  awayCompetitionClubId: string;
  matchNumberInRound: number;
};

/**
 * Generates a balanced home-away double round-robin schedule using the circle method.
 * - Each pair of clubs plays twice: once at home (leg 1) and once away (leg 2).
 * - If the club count is odd, a bye slot is used so every club gets 1 bye per leg.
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
