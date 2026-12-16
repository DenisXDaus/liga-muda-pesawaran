export type StandingClubEntry = {
  id: string;
  clubId: string;
  clubName: string;
  logoUrl: string | null;
};

export type StandingApprovedMatch = {
  homeCompetitionClubId: string;
  awayCompetitionClubId: string;
  homeScore: number | null;
  awayScore: number | null;
};

export type StandingPointAdjustment = {
  competitionClubId: string;
  pointsDelta: number;
};

export type StandingRow = {
  position: number;
  id: string;
  clubId: string;
  clubName: string;
  logoUrl: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  adjustmentPoints: number;
  points: number;
};

export function calculateStandings(input: {
  clubs: StandingClubEntry[];
  matches: StandingApprovedMatch[];
  adjustments?: StandingPointAdjustment[];
  winPoints: number;
  drawPoints: number;
  lossPoints: number;
}): StandingRow[] {
  const table = new Map(
    input.clubs.map((entry) => [
      entry.id,
      {
        id: entry.id,
        clubId: entry.clubId,
        clubName: entry.clubName,
        logoUrl: entry.logoUrl,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        adjustmentPoints: 0,
        points: 0,
      },
    ]),
  );

  for (const match of input.matches) {
    const home = table.get(match.homeCompetitionClubId);
    const away = table.get(match.awayCompetitionClubId);
    if (!home || !away || match.homeScore === null || match.awayScore === null) continue;

    home.played += 1;
    away.played += 1;
    home.goalsFor += match.homeScore;
    home.goalsAgainst += match.awayScore;
    away.goalsFor += match.awayScore;
    away.goalsAgainst += match.homeScore;

    if (match.homeScore > match.awayScore) {
      home.won += 1;
      away.lost += 1;
      home.points += input.winPoints;
      away.points += input.lossPoints;
    } else if (match.homeScore < match.awayScore) {
      away.won += 1;
      home.lost += 1;
      away.points += input.winPoints;
      home.points += input.lossPoints;
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += input.drawPoints;
      away.points += input.drawPoints;
    }
  }

  for (const adjustment of input.adjustments ?? []) {
    const row = table.get(adjustment.competitionClubId);
    if (!row) continue;
    row.adjustmentPoints += adjustment.pointsDelta;
    row.points += adjustment.pointsDelta;
  }

  return [...table.values()]
    .map((row) => ({
      ...row,
      goalDifference: row.goalsFor - row.goalsAgainst,
    }))
    .sort((left, right) =>
      right.points - left.points ||
      right.goalDifference - left.goalDifference ||
      right.goalsFor - left.goalsFor ||
      left.clubName.localeCompare(right.clubName, "id"),
    )
    .map((row, index) => ({
      ...row,
      position: index + 1,
    }));
}
