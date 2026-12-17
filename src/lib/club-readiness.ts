export const MIN_CLUB_ACTIVE_PLAYERS = 11;

export type ClubPlayerRecord = {
  id: string;
  clubId: string;
  isActive: boolean;
};

export type ClubReadinessResult = {
  activePlayerCount: number;
  minRequired: number;
  eligible: boolean;
  missingCount: number;
  label: "Memenuhi" | "Belum memenuhi";
};

export function evaluateClubReadinessFromCount(activePlayerCount: number): ClubReadinessResult {
  const safeCount = Number.isInteger(activePlayerCount) && activePlayerCount > 0 ? activePlayerCount : 0;
  const eligible = safeCount >= MIN_CLUB_ACTIVE_PLAYERS;
  return {
    activePlayerCount: safeCount,
    minRequired: MIN_CLUB_ACTIVE_PLAYERS,
    eligible,
    missingCount: eligible ? 0 : MIN_CLUB_ACTIVE_PLAYERS - safeCount,
    label: eligible ? "Memenuhi" : "Belum memenuhi",
  };
}

export function evaluateClubCompetitionReadiness(
  clubId: string,
  players: ClubPlayerRecord[],
): ClubReadinessResult {
  const uniqueActiveIds = new Set<string>();
  for (const player of players) {
    if (player.clubId !== clubId || !player.isActive) continue;
    uniqueActiveIds.add(player.id);
  }
  return evaluateClubReadinessFromCount(uniqueActiveIds.size);
}
