import { MatchEventType, MatchStatus } from "@/generated/prisma/enums";

export type MatchScoreEvent = {
  eventType: MatchEventType;
  clubId: string | null;
};

export const selectableMatchEventTypes: readonly MatchEventType[] = [
  MatchEventType.GOAL,
  MatchEventType.OWN_GOAL,
  MatchEventType.PENALTY_SCORED,
  MatchEventType.PENALTY_MISSED,
  MatchEventType.YELLOW_CARD,
  MatchEventType.RED_CARD,
  MatchEventType.SUBSTITUTION,
];

export const selectableAdminFilterStatuses: readonly MatchStatus[] = [
  MatchStatus.UPCOMING,
  MatchStatus.LIVE,
  MatchStatus.HALFTIME,
  MatchStatus.FINISHED_PENDING_REVIEW,
  MatchStatus.FINISHED,
  MatchStatus.POSTPONED,
  MatchStatus.CANCELLED,
];

export function isScoringEventType(eventType: MatchEventType) {
  return eventType === MatchEventType.GOAL ||
    eventType === MatchEventType.PENALTY_SCORED ||
    eventType === MatchEventType.PENALTY_GOAL;
}

export function supportsAssistEventType(eventType: MatchEventType) {
  return isScoringEventType(eventType);
}

export function calculateMatchScore(
  events: MatchScoreEvent[],
  homeClubId: string,
  awayClubId: string,
) {
  let homeScore = 0;
  let awayScore = 0;
  for (const event of events) {
    if (event.eventType === MatchEventType.OWN_GOAL) {
      if (event.clubId === homeClubId) awayScore += 1;
      if (event.clubId === awayClubId) homeScore += 1;
      continue;
    }
    if (isScoringEventType(event.eventType)) {
      if (event.clubId === homeClubId) homeScore += 1;
      if (event.clubId === awayClubId) awayScore += 1;
    }
  }
  return { homeScore, awayScore };
}

export function summarizeMatchEventStats(
  events: MatchScoreEvent[],
  homeClubId: string,
  awayClubId: string,
) {
  const init = () => ({
    goals: 0,
    ownGoalsForOpponent: 0,
    penaltiesScored: 0,
    penaltiesMissed: 0,
    yellowCards: 0,
    redCards: 0,
    substitutions: 0,
  });
  const home = init();
  const away = init();

  for (const event of events) {
    const target = event.clubId === homeClubId ? home : event.clubId === awayClubId ? away : null;
    if (!target) continue;
    switch (event.eventType) {
      case MatchEventType.GOAL:
        target.goals += 1;
        break;
      case MatchEventType.PENALTY_SCORED:
      case MatchEventType.PENALTY_GOAL:
        target.goals += 1;
        target.penaltiesScored += 1;
        break;
      case MatchEventType.PENALTY_MISSED:
        target.penaltiesMissed += 1;
        break;
      case MatchEventType.OWN_GOAL:
        target.ownGoalsForOpponent += 1;
        break;
      case MatchEventType.YELLOW_CARD:
        target.yellowCards += 1;
        break;
      case MatchEventType.RED_CARD:
        target.redCards += 1;
        break;
      case MatchEventType.SUBSTITUTION:
        target.substitutions += 1;
        break;
    }
  }

  return { home, away };
}

export function validateMatchEventRelationRules(input: {
  eventType: MatchEventType;
  playerMatchId: string;
  relatedPlayerMatchId: string | null;
  assistMatchPlayerId: string | null;
}): string | null {
  if (input.eventType === MatchEventType.SUBSTITUTION) {
    if (!input.relatedPlayerMatchId) {
      return "Pergantian pemain wajib mencatat pemain keluar dan masuk.";
    }
    if (input.relatedPlayerMatchId === input.playerMatchId) {
      return "Pemain keluar dan pemain masuk tidak boleh orang yang sama.";
    }
  }
  if (input.assistMatchPlayerId) {
    if (!supportsAssistEventType(input.eventType)) {
      return "Assist hanya dapat dicatat pada kejadian gol atau gol penalti.";
    }
    if (input.assistMatchPlayerId === input.playerMatchId) {
      return "Pemberi assist tidak boleh sama dengan pencetak gol.";
    }
  }
  return null;
}

export function isUpcomingMatchStatus(status: MatchStatus) {
  return status === MatchStatus.UPCOMING || status === MatchStatus.SCHEDULED;
}

export function isLiveMatchStatus(status: MatchStatus) {
  return status === MatchStatus.LIVE ||
    status === MatchStatus.HALFTIME ||
    status === MatchStatus.IN_PROGRESS;
}

export function isSubmittedMatchStatus(status: MatchStatus) {
  return status === MatchStatus.FINISHED_PENDING_REVIEW ||
    status === MatchStatus.PENDING_APPROVAL;
}

export function isApprovedMatchStatus(status: MatchStatus) {
  return status === MatchStatus.FINISHED ||
    status === MatchStatus.APPROVED;
}

export function isMatchScheduleEditable(status: MatchStatus, resultSubmittedAt: Date | null) {
  if (resultSubmittedAt) return false;
  return !isLiveMatchStatus(status) &&
    !isSubmittedMatchStatus(status) &&
    !isApprovedMatchStatus(status);
}

export function isMatchLineupEditableForCoach(status: MatchStatus, resultSubmittedAt: Date | null) {
  return !resultSubmittedAt && (isUpcomingMatchStatus(status) || status === MatchStatus.POSTPONED);
}

export function isMatchLineupEditableForAdmin(status: MatchStatus, resultSubmittedAt: Date | null) {
  if (resultSubmittedAt) return false;
  return !isSubmittedMatchStatus(status) &&
    !isApprovedMatchStatus(status) &&
    status !== MatchStatus.CANCELLED;
}

export function canRefereeChangeLiveStatus(
  currentStatus: MatchStatus,
  nextStatus: MatchStatus,
  resultSubmittedAt: Date | null,
) {
  if (resultSubmittedAt) return false;
  if (nextStatus === MatchStatus.LIVE) {
    return isUpcomingMatchStatus(currentStatus) || currentStatus === MatchStatus.HALFTIME;
  }
  if (nextStatus === MatchStatus.HALFTIME) {
    return currentStatus === MatchStatus.LIVE || currentStatus === MatchStatus.IN_PROGRESS;
  }
  return false;
}

export function shouldPollMatchStatus(status: MatchStatus) {
  return isUpcomingMatchStatus(status) ||
    isLiveMatchStatus(status) ||
    isSubmittedMatchStatus(status);
}

export const PENDING_MATCH_MIGRATION_MESSAGE =
  "Migration database modul Pertandingan & Wasit terbaru (termasuk 20261216000000, 20261216000001, dan 20261217000000) belum sepenuhnya diterapkan ke database.";

export function isMissingMatchStatusEnumValueError(error: unknown) {
  return error instanceof Error &&
    /invalid input value for enum "MatchStatus"/i.test(error.message);
}

export function isMissingOfficerOrLineupColumnError(error: unknown) {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (code === "P2022") return true;
  }
  if (!(error instanceof Error)) return false;
  return /unknown field\s+`?(refereeName|isCaptain|jerseyNumberSnapshot)`?/i.test(error.message) ||
    /column\s+.*(referee_name|is_captain|jersey_number_snapshot).*\s+does not exist/i.test(error.message);
}

export function isPendingMatchMigrationError(error: unknown) {
  if (isMissingOfficerOrLineupColumnError(error)) return true;
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (code === "P2021" || code === "P2022") return true;
  }
  if (!(error instanceof Error)) return false;
  return /invalid input value for enum "(MatchStatus|UserRole|MatchEventType)"/i.test(error.message) ||
    /unknown field\s+`?(refereeName|isCaptain|jerseyNumberSnapshot|code|deletedAt|resultSubmittedAt)`?/i.test(error.message) ||
    /column\s+.+\s+does not exist/i.test(error.message) ||
    /relation\s+"match_result_submissions"\s+does not exist/i.test(error.message);
}

export function formatMatchMinute(minute: number, addedTime = 0) {
  return addedTime > 0 ? `${minute}+${addedTime}'` : `${minute}'`;
}

export function matchEventLabel(type: MatchEventType | string) {
  const labels: Record<string, string> = {
    GOAL: "Gol",
    OWN_GOAL: "Gol bunuh diri",
    YELLOW_CARD: "Kartu kuning",
    RED_CARD: "Kartu merah",
    SUBSTITUTION: "Pergantian pemain",
    PENALTY_SCORED: "Gol penalti",
    PENALTY_MISSED: "Penalti gagal",
    PENALTY_GOAL: "Gol penalti",
  };
  return labels[type] ?? type;
}

export function matchStatusLabel(status: MatchStatus) {
  const labels: Record<MatchStatus, string> = {
    UPCOMING: "Akan datang",
    LIVE: "LIVE",
    HALFTIME: "Istirahat",
    FINISHED_PENDING_REVIEW: "Menunggu verifikasi",
    FINISHED: "Selesai",
    SCHEDULED: "Terjadwal",
    IN_PROGRESS: "Berlangsung",
    PENDING_APPROVAL: "Menunggu verifikasi",
    APPROVED: "Selesai",
    POSTPONED: "Ditunda",
    CANCELLED: "Dibatalkan",
  };
  return labels[status];
}
