import "server-only";

import { z } from "zod";
import {
  CompetitionPlayerStatus,
  CompetitionStatus,
  MatchEventType,
  MatchStatus,
  RegistrationStatus,
  UserRole,
} from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { getActiveCoachAgeScopes } from "@/lib/coach-age-categories";
import {
  isMissingMatchStatusEnumValueError,
  isMissingOfficerOrLineupColumnError,
  isPendingMatchMigrationError,
} from "@/lib/match-rules";
import { prisma } from "@/lib/prisma";
import { calculateStandings } from "@/lib/standings-rules";

const idSchema = z.string().uuid();
const publicCompetitionStatuses: CompetitionStatus[] = [
  CompetitionStatus.REGISTRATION,
  CompetitionStatus.ACTIVE,
  CompetitionStatus.COMPLETED,
];

const matchDetailBaseSelect = {
  id: true,
  code: true,
  competitionId: true,
  homeCompetitionClubId: true,
  awayCompetitionClubId: true,
  kickoffAt: true,
  venue: true,
  round: true,
  leg: true,
  homeScore: true,
  awayScore: true,
  status: true,
  refereeId: true,
  resultSubmittedAt: true,
  approvedAt: true,
  correctionReason: true,
  correctedAt: true,
  referee: { select: { id: true, fullName: true } },
  competition: {
    select: {
      id: true,
      name: true,
      season: { select: { id: true, name: true, year: true } },
      ageCategory: { select: { id: true, name: true, code: true, minAge: true, maxAge: true } },
    },
  },
  homeEntry: { select: { id: true, clubId: true, club: { select: { id: true, name: true, logoUrl: true } } } },
  awayEntry: { select: { id: true, clubId: true, club: { select: { id: true, name: true, logoUrl: true } } } },
  events: {
    where: { deletedAt: null },
    orderBy: [{ minute: "asc" as const }, { addedTime: "asc" as const }, { createdAt: "asc" as const }],
    select: {
      id: true,
      clubId: true,
      playerMatchId: true,
      relatedPlayerMatchId: true,
      assistMatchPlayerId: true,
      eventType: true,
      minute: true,
      addedTime: true,
      notes: true,
      createdAt: true,
      updatedAt: true,
      recorder: { select: { id: true, fullName: true } },
      updater: { select: { id: true, fullName: true } },
      player: {
        select: {
          id: true,
          competitionPlayer: { select: { playerProfile: { select: { id: true, fullName: true, photoUrl: true } } } },
        },
      },
      relatedPlayer: {
        select: {
          id: true,
          competitionPlayer: { select: { playerProfile: { select: { id: true, fullName: true, photoUrl: true } } } },
        },
      },
      assistPlayer: {
        select: {
          id: true,
          competitionPlayer: { select: { playerProfile: { select: { id: true, fullName: true, photoUrl: true } } } },
        },
      },
    },
  },
};

const matchDetailSelect = {
  ...matchDetailBaseSelect,
  refereeName: true,
  players: {
    orderBy: [{ isStarter: "desc" as const }, { competitionPlayer: { playerProfile: { fullName: "asc" as const } } }],
    select: {
      id: true,
      isStarter: true,
      isCaptain: true,
      appeared: true,
      minutesPlayed: true,
      jerseyNumberSnapshot: true,
      positionSnapshot: true,
      competitionPlayerId: true,
      competitionClubId: true,
      competitionPlayer: {
        select: {
          id: true,
          clubId: true,
          jerseyNumber: true,
          playerProfile: { select: { id: true, fullName: true, photoUrl: true, position: true, jerseyNumber: true } },
        },
      },
    },
  },
};

const matchDetailLegacySelect = {
  ...matchDetailBaseSelect,
  players: {
    orderBy: [{ isStarter: "desc" as const }, { competitionPlayer: { playerProfile: { fullName: "asc" as const } } }],
    select: {
      id: true,
      isStarter: true,
      appeared: true,
      minutesPlayed: true,
      positionSnapshot: true,
      competitionPlayerId: true,
      competitionClubId: true,
      competitionPlayer: {
        select: {
          id: true,
          clubId: true,
          jerseyNumber: true,
          playerProfile: { select: { id: true, fullName: true, photoUrl: true, position: true, jerseyNumber: true } },
        },
      },
    },
  },
};

function normalizeLegacyMatchDetail<
  T extends { players: readonly object[] },
>(match: T): Omit<T, "players"> & {
  refereeName: string | null;
  players: Array<T["players"][number] & { isCaptain: boolean; jerseyNumberSnapshot: number | null }>;
} {
  return {
    ...match,
    refereeName: null,
    players: match.players.map((player) => ({
      ...(player as T["players"][number]),
      isCaptain: false,
      jerseyNumberSnapshot: null,
    })),
  };
}

export async function getAdminReferees() {
  await requireRole(UserRole.ADMIN);
  try {
    const referees = await prisma.users.findMany({
      where: { role: UserRole.REFEREE },
      orderBy: [{ isActive: "desc" }, { fullName: "asc" }],
      select: { id: true, fullName: true, email: true, isActive: true },
    });
    return { referees, migrationRequired: false };
  } catch (error) {
    if (isPendingMatchMigrationError(error)) {
      return { referees: [], migrationRequired: true };
    }
    throw error;
  }
}

export async function getAdminMatches(
  search?: string,
  status?: MatchStatus | "ALL",
  competitionId?: string,
  seasonId?: string,
  ageCategoryId?: string,
) {
  await requireRole(UserRole.ADMIN);
  const query = search?.trim().slice(0, 100) ?? "";
  const validCompetitionId = competitionId && idSchema.safeParse(competitionId).success ? competitionId : undefined;
  const validSeasonId = seasonId && idSchema.safeParse(seasonId).success ? seasonId : undefined;
  const validAgeCategoryId = ageCategoryId && idSchema.safeParse(ageCategoryId).success ? ageCategoryId : undefined;
  try {
    const matches = await prisma.matches.findMany({
      where: {
        ...(validCompetitionId ? { competitionId: validCompetitionId } : {}),
        ...(validSeasonId || validAgeCategoryId
          ? {
              competition: {
                ...(validSeasonId ? { seasonId: validSeasonId } : {}),
                ...(validAgeCategoryId ? { ageCategoryId: validAgeCategoryId } : {}),
              },
            }
          : {}),
        ...(status && status !== "ALL" ? { status } : {}),
        ...(query ? {
          OR: [
            { code: { contains: query, mode: "insensitive" } },
            { venue: { contains: query, mode: "insensitive" } },
            { refereeName: { contains: query, mode: "insensitive" } },
            { homeEntry: { club: { name: { contains: query, mode: "insensitive" } } } },
            { awayEntry: { club: { name: { contains: query, mode: "insensitive" } } } },
          ],
        } : {}),
      },
      orderBy: [{ kickoffAt: "desc" }, { id: "asc" }],
      select: {
        id: true,
        code: true,
        kickoffAt: true,
        venue: true,
        round: true,
        leg: true,
        homeScore: true,
        awayScore: true,
        status: true,
        refereeName: true,
        competition: {
          select: {
            id: true,
            name: true,
            season: { select: { id: true, name: true, year: true } },
            ageCategory: { select: { id: true, name: true } },
          },
        },
        homeEntry: { select: { club: { select: { id: true, name: true, logoUrl: true } } } },
        awayEntry: { select: { club: { select: { id: true, name: true, logoUrl: true } } } },
        referee: { select: { id: true, fullName: true } },
      },
    });
    return { matches, migrationRequired: false };
  } catch (error) {
    if (isMissingOfficerOrLineupColumnError(error)) {
      try {
        const legacyMatches = await prisma.matches.findMany({
          where: {
            ...(validCompetitionId ? { competitionId: validCompetitionId } : {}),
            ...(validSeasonId || validAgeCategoryId
              ? {
                  competition: {
                    ...(validSeasonId ? { seasonId: validSeasonId } : {}),
                    ...(validAgeCategoryId ? { ageCategoryId: validAgeCategoryId } : {}),
                  },
                }
              : {}),
            ...(status && status !== "ALL" ? { status } : {}),
            ...(query ? {
              OR: [
                { code: { contains: query, mode: "insensitive" } },
                { venue: { contains: query, mode: "insensitive" } },
                { homeEntry: { club: { name: { contains: query, mode: "insensitive" } } } },
                { awayEntry: { club: { name: { contains: query, mode: "insensitive" } } } },
              ],
            } : {}),
          },
          orderBy: [{ kickoffAt: "desc" }, { id: "asc" }],
          select: {
            id: true,
            code: true,
            kickoffAt: true,
            venue: true,
            round: true,
            leg: true,
            homeScore: true,
            awayScore: true,
            status: true,
            competition: {
              select: {
                id: true,
                name: true,
                season: { select: { id: true, name: true, year: true } },
                ageCategory: { select: { id: true, name: true } },
              },
            },
            homeEntry: { select: { club: { select: { id: true, name: true, logoUrl: true } } } },
            awayEntry: { select: { club: { select: { id: true, name: true, logoUrl: true } } } },
            referee: { select: { id: true, fullName: true } },
          },
        });
        return {
          matches: legacyMatches.map((m) => ({ ...m, refereeName: null as string | null })),
          migrationRequired: true,
        };
      } catch (legacyError) {
        if (isPendingMatchMigrationError(legacyError)) {
          return { matches: [], migrationRequired: true };
        }
        throw legacyError;
      }
    }
    if (isPendingMatchMigrationError(error)) {
      return { matches: [], migrationRequired: true };
    }
    throw error;
  }
}

export async function getMatchFormOptions() {
  await requireRole(UserRole.ADMIN);
  const [competitions, seasons, ageCategories] = await Promise.all([
    prisma.competitions.findMany({
      where: { status: { in: [CompetitionStatus.REGISTRATION, CompetitionStatus.ACTIVE] } },
      orderBy: [{ season: { year: "desc" } }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        matchSystem: true,
        season: { select: { id: true, name: true, year: true } },
        ageCategory: { select: { id: true, name: true, code: true } },
        _count: { select: { matches: true } },
        clubs: {
          where: { status: RegistrationStatus.APPROVED },
          orderBy: { club: { name: "asc" } },
          select: { id: true, club: { select: { id: true, name: true, logoUrl: true } } },
        },
        matches: {
          where: { status: { not: MatchStatus.CANCELLED } },
          select: { homeCompetitionClubId: true, awayCompetitionClubId: true, leg: true, round: true },
        },
      },
    }),
    prisma.seasons.findMany({
      orderBy: [{ year: "desc" }, { name: "asc" }],
      select: { id: true, name: true, year: true },
    }),
    prisma.age_categories.findMany({
      where: { isActive: true },
      orderBy: [{ minAge: "asc" }, { name: "asc" }],
      select: { id: true, name: true, code: true },
    }),
  ]);
  try {
    const referees = await prisma.users.findMany({
      where: { role: UserRole.REFEREE, isActive: true },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true, email: true },
    });
    return { competitions, seasons, ageCategories, referees, migrationRequired: false };
  } catch (error) {
    if (isPendingMatchMigrationError(error)) {
      return { competitions, seasons, ageCategories, referees: [], migrationRequired: true };
    }
    throw error;
  }
}

export async function getPublicMatches(search?: string) {
  const query = search?.trim().slice(0, 100) ?? "";
  try {
    return await prisma.matches.findMany({
      where: {
        ...(query ? {
          OR: [
            { code: { contains: query, mode: "insensitive" } },
            { homeEntry: { club: { name: { contains: query, mode: "insensitive" } } } },
            { awayEntry: { club: { name: { contains: query, mode: "insensitive" } } } },
          ],
        } : {}),
        competition: { status: { in: [CompetitionStatus.ACTIVE, CompetitionStatus.COMPLETED] } },
      },
      orderBy: [{ kickoffAt: "desc" }, { id: "asc" }],
      select: {
        id: true,
        code: true,
        kickoffAt: true,
        venue: true,
        round: true,
        leg: true,
        homeScore: true,
        awayScore: true,
        status: true,
        competition: { select: { id: true, name: true, ageCategory: { select: { name: true } } } },
        homeEntry: { select: { club: { select: { name: true, logoUrl: true } } } },
        awayEntry: { select: { club: { select: { name: true, logoUrl: true } } } },
      },
    });
  } catch (error) {
    if (!isPendingMatchMigrationError(error)) throw error;
    const legacy = await prisma.matches.findMany({
      where: {
        ...(query ? {
          OR: [
            { homeEntry: { club: { name: { contains: query, mode: "insensitive" } } } },
            { awayEntry: { club: { name: { contains: query, mode: "insensitive" } } } },
          ],
        } : {}),
        competition: { status: { in: [CompetitionStatus.ACTIVE, CompetitionStatus.COMPLETED] } },
      },
      orderBy: [{ kickoffAt: "desc" }, { id: "asc" }],
      select: {
        id: true,
        kickoffAt: true,
        venue: true,
        round: true,
        leg: true,
        homeScore: true,
        awayScore: true,
        status: true,
        competition: { select: { id: true, name: true, ageCategory: { select: { name: true } } } },
        homeEntry: { select: { club: { select: { name: true, logoUrl: true } } } },
        awayEntry: { select: { club: { select: { name: true, logoUrl: true } } } },
      },
    });
    return legacy.map((match) => ({ ...match, code: null as string | null }));
  }
}

export async function getAdminMatchDetail(matchId: string) {
  await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(matchId).success) return null;
  try {
    const submissionsSelect = {
      resultSubmissions: {
        select: {
          id: true,
          submittedAt: true,
          homeScore: true,
          awayScore: true,
          correctionReason: true,
          correctedAt: true,
          correctedHomeScore: true,
          correctedAwayScore: true,
          submitter: { select: { fullName: true } },
          corrector: { select: { fullName: true } },
        },
      },
    };
    const match = await prisma.matches.findUnique({
      where: { id: matchId },
      select: {
        ...matchDetailSelect,
        ...submissionsSelect,
      },
    }).catch(async (error) => {
      if (!isMissingOfficerOrLineupColumnError(error)) throw error;
      const legacy = await prisma.matches.findUnique({
        where: { id: matchId },
        select: {
          ...matchDetailLegacySelect,
          ...submissionsSelect,
        },
      });
      return legacy ? normalizeLegacyMatchDetail(legacy) : null;
    });
    if (!match) return null;

    const [referees, approvedClubs, eligiblePlayers, auditHistory] = await Promise.all([
      prisma.users.findMany({
        where: { role: UserRole.REFEREE, isActive: true },
        orderBy: { fullName: "asc" },
        select: { id: true, fullName: true, email: true },
      }),
      prisma.competition_clubs.findMany({
        where: { competitionId: match.competitionId, status: RegistrationStatus.APPROVED },
        orderBy: { club: { name: "asc" } },
        select: { id: true, club: { select: { id: true, name: true } } },
      }),
      prisma.competition_players.findMany({
        where: {
          competitionId: match.competitionId,
          competitionClubId: { in: [match.homeCompetitionClubId, match.awayCompetitionClubId] },
          status: { in: [CompetitionPlayerStatus.APPROVED, CompetitionPlayerStatus.ACTIVE] },
        },
        orderBy: { playerProfile: { fullName: "asc" } },
        select: {
          id: true,
          competitionClubId: true,
          clubId: true,
          jerseyNumber: true,
          playerProfile: { select: { id: true, fullName: true, position: true, jerseyNumber: true } },
        },
      }),
      prisma.audit_logs.findMany({
        where: { entityType: "match", entityId: match.id },
        orderBy: { createdAt: "desc" },
        take: 25,
        select: {
          id: true,
          action: true,
          beforeData: true,
          afterData: true,
          createdAt: true,
          actor: { select: { fullName: true, role: true } },
        },
      }),
    ]);

    return {
      match,
      referees,
      approvedClubs,
      homeEligiblePlayers: eligiblePlayers.filter((p) => p.competitionClubId === match.homeCompetitionClubId),
      awayEligiblePlayers: eligiblePlayers.filter((p) => p.competitionClubId === match.awayCompetitionClubId),
      auditHistory,
    };
  } catch (error) {
    if (isPendingMatchMigrationError(error)) return null;
    throw error;
  }
}

export async function getRefereeMatchDetail(matchId: string) {
  const referee = await requireRole(UserRole.REFEREE);
  if (!idSchema.safeParse(matchId).success) return null;
  try {
    return await prisma.matches.findFirst({
      where: { id: matchId, refereeId: referee.id },
      select: matchDetailSelect,
    }).catch(async (error) => {
      if (!isMissingOfficerOrLineupColumnError(error)) throw error;
      const legacy = await prisma.matches.findFirst({
        where: { id: matchId, refereeId: referee.id },
        select: matchDetailLegacySelect,
      });
      return legacy ? normalizeLegacyMatchDetail(legacy) : null;
    });
  } catch (error) {
    if (isPendingMatchMigrationError(error)) return null;
    throw error;
  }
}

export async function getPublicMatchDetail(matchId: string) {
  if (!idSchema.safeParse(matchId).success) return null;
  try {
    return await prisma.matches.findFirst({
      where: {
        id: matchId,
        competition: { status: { in: publicCompetitionStatuses } },
      },
      select: matchDetailSelect,
    }).catch(async (error) => {
      if (!isMissingOfficerOrLineupColumnError(error)) throw error;
      const legacy = await prisma.matches.findFirst({
        where: {
          id: matchId,
          competition: { status: { in: publicCompetitionStatuses } },
        },
        select: matchDetailLegacySelect,
      });
      return legacy ? normalizeLegacyMatchDetail(legacy) : null;
    });
  } catch (error) {
    if (isPendingMatchMigrationError(error)) return null;
    throw error;
  }
}

export async function getRefereeMatches() {
  const referee = await requireRole(UserRole.REFEREE);
  try {
    return await prisma.matches.findMany({
      where: { refereeId: referee.id },
      orderBy: [{ kickoffAt: "desc" }, { id: "asc" }],
      select: {
        id: true,
        code: true,
        kickoffAt: true,
        venue: true,
        homeScore: true,
        awayScore: true,
        status: true,
        refereeName: true,
        competition: { select: { name: true, ageCategory: { select: { name: true } } } },
        homeEntry: { select: { club: { select: { name: true, logoUrl: true } } } },
        awayEntry: { select: { club: { select: { name: true, logoUrl: true } } } },
      },
    }).catch(async (error) => {
      if (!isMissingOfficerOrLineupColumnError(error)) throw error;
      const legacy = await prisma.matches.findMany({
        where: { refereeId: referee.id },
        orderBy: [{ kickoffAt: "desc" }, { id: "asc" }],
        select: {
          id: true,
          code: true,
          kickoffAt: true,
          venue: true,
          homeScore: true,
          awayScore: true,
          status: true,
          competition: { select: { name: true, ageCategory: { select: { name: true } } } },
          homeEntry: { select: { club: { select: { name: true, logoUrl: true } } } },
          awayEntry: { select: { club: { select: { name: true, logoUrl: true } } } },
        },
      });
      return legacy.map((m) => ({ ...m, refereeName: null as string | null }));
    });
  } catch (error) {
    if (isPendingMatchMigrationError(error)) return [];
    throw error;
  }
}

export async function getCoachMatches() {
  const coach = await requireRole(UserRole.COACH);
  const scopes = await getActiveCoachAgeScopes(prisma, coach.id);
  if (scopes.length !== 1) {
    return { club: null, matches: [], migrationRequired: false };
  }
  const club = await prisma.clubs.findFirst({
    where: { id: scopes[0].clubId, isActive: true },
    select: { id: true, name: true },
  });
  if (!club) return { club: null, matches: [], migrationRequired: false };

  const categoryIds = scopes[0].ageCategories.flatMap((c) => (c.id ? [c.id] : []));
  try {
    const matches = await prisma.matches.findMany({
      where: {
        ...(categoryIds.length ? { competition: { ageCategoryId: { in: categoryIds } } } : {}),
        OR: [
          { homeEntry: { clubId: club.id } },
          { awayEntry: { clubId: club.id } },
        ],
      },
      orderBy: [{ kickoffAt: "desc" }, { id: "asc" }],
      select: {
        id: true,
        code: true,
        kickoffAt: true,
        venue: true,
        round: true,
        leg: true,
        homeScore: true,
        awayScore: true,
        status: true,
        competition: { select: { id: true, name: true, ageCategory: { select: { name: true } } } },
        homeEntry: { select: { id: true, clubId: true, club: { select: { name: true, logoUrl: true } } } },
        awayEntry: { select: { id: true, clubId: true, club: { select: { name: true, logoUrl: true } } } },
        _count: { select: { players: true } },
      },
    });
    return { club, matches, migrationRequired: false };
  } catch (error) {
    if (isPendingMatchMigrationError(error)) {
      return { club, matches: [], migrationRequired: true };
    }
    throw error;
  }
}

export async function getCoachMatchDetail(matchId: string) {
  const coach = await requireRole(UserRole.COACH);
  if (!idSchema.safeParse(matchId).success) return null;
  const scopes = await getActiveCoachAgeScopes(prisma, coach.id);
  if (scopes.length !== 1) return null;
  const clubId = scopes[0].clubId;
  const categoryIds = scopes[0].ageCategories.flatMap((c) => (c.id ? [c.id] : []));

  try {
    const coachMatchWhere = {
      id: matchId,
      ...(categoryIds.length ? { competition: { ageCategoryId: { in: categoryIds } } } : {}),
      OR: [
        { homeEntry: { clubId } },
        { awayEntry: { clubId } },
      ],
    };
    const match = await prisma.matches.findFirst({
      where: coachMatchWhere,
      select: matchDetailSelect,
    }).catch(async (error) => {
      if (!isMissingOfficerOrLineupColumnError(error)) throw error;
      const legacy = await prisma.matches.findFirst({
        where: coachMatchWhere,
        select: matchDetailLegacySelect,
      });
      return legacy ? normalizeLegacyMatchDetail(legacy) : null;
    });
    if (!match) return null;

    const coachCompetitionClubId =
      match.homeEntry.clubId === clubId
        ? match.homeEntry.id
        : match.awayEntry.clubId === clubId
          ? match.awayEntry.id
          : null;
    if (!coachCompetitionClubId) return null;

    const eligiblePlayers = await prisma.competition_players.findMany({
      where: {
        competitionId: match.competitionId,
        competitionClubId: coachCompetitionClubId,
        clubId,
        status: { in: [CompetitionPlayerStatus.APPROVED, CompetitionPlayerStatus.ACTIVE] },
      },
      orderBy: { playerProfile: { fullName: "asc" } },
      select: {
        id: true,
        competitionClubId: true,
        clubId: true,
        jerseyNumber: true,
        playerProfile: { select: { id: true, fullName: true, position: true, jerseyNumber: true } },
      },
    });

    return { match, coachClubId: clubId, coachCompetitionClubId, eligiblePlayers };
  } catch (error) {
    if (isPendingMatchMigrationError(error)) return null;
    throw error;
  }
}

export async function getPlayerMatches() {
  const user = await requireRole(UserRole.PLAYER);
  const profile = await prisma.player_profiles.findFirst({
    where: { userId: user.id, isActive: true },
    select: {
      id: true,
      fullName: true,
      clubId: true,
      club: { select: { id: true, name: true } },
    },
  });
  if (!profile) return null;

  try {
    const matches = await prisma.matches.findMany({
      where: {
        competition: { status: { in: publicCompetitionStatuses } },
        OR: [
          { homeEntry: { clubId: profile.clubId } },
          { awayEntry: { clubId: profile.clubId } },
        ],
      },
      orderBy: [{ kickoffAt: "desc" }, { id: "asc" }],
      select: {
        id: true,
        code: true,
        kickoffAt: true,
        venue: true,
        round: true,
        leg: true,
        homeScore: true,
        awayScore: true,
        status: true,
        competition: { select: { id: true, name: true, ageCategory: { select: { name: true } } } },
        homeEntry: { select: { clubId: true, club: { select: { name: true, logoUrl: true } } } },
        awayEntry: { select: { clubId: true, club: { select: { name: true, logoUrl: true } } } },
      },
    });
    return { profile, email: user.email ?? null, matches, migrationRequired: false };
  } catch (error) {
    if (isPendingMatchMigrationError(error)) {
      return { profile, email: user.email ?? null, matches: [], migrationRequired: true };
    }
    throw error;
  }
}

export async function getCompetitionStanding(competitionId: string) {
  if (!idSchema.safeParse(competitionId).success) return null;
  const queryCompetition = (includeExtendedMatchStatuses: boolean) =>
    prisma.competitions.findFirst({
      where: { id: competitionId, status: { in: publicCompetitionStatuses } },
      select: {
        id: true,
        name: true,
        winPoints: true,
        drawPoints: true,
        lossPoints: true,
        season: { select: { name: true, year: true } },
        ageCategory: { select: { name: true } },
        clubs: {
          where: { status: RegistrationStatus.APPROVED },
          select: { id: true, club: { select: { id: true, name: true, logoUrl: true } } },
        },
        adjustments: {
          select: { competitionClubId: true, pointsDelta: true },
        },
        matches: {
          where: {
            ...(includeExtendedMatchStatuses
              ? { OR: [{ status: MatchStatus.FINISHED }, { status: MatchStatus.APPROVED }] }
              : { status: MatchStatus.APPROVED }),
            approvedAt: { not: null },
            homeScore: { not: null },
            awayScore: { not: null },
          },
          select: { homeCompetitionClubId: true, awayCompetitionClubId: true, homeScore: true, awayScore: true },
        },
      },
    });

  let competition: Awaited<ReturnType<typeof queryCompetition>>;
  try {
    competition = await queryCompetition(true);
  } catch (error) {
    if (!isMissingMatchStatusEnumValueError(error)) throw error;
    competition = await queryCompetition(false);
  }
  if (!competition) return null;

  const rows = calculateStandings({
    clubs: competition.clubs.map((entry) => ({
      id: entry.id,
      clubId: entry.club.id,
      clubName: entry.club.name,
      logoUrl: entry.club.logoUrl,
    })),
    matches: competition.matches,
    adjustments: competition.adjustments,
    winPoints: competition.winPoints,
    drawPoints: competition.drawPoints,
    lossPoints: competition.lossPoints,
  });

  return { competition, rows };
}

export async function getCompetitionPlayerStats(competitionId: string) {
  if (!idSchema.safeParse(competitionId).success) return null;
  const competition = await prisma.competitions.findFirst({
    where: { id: competitionId, status: { in: publicCompetitionStatuses } },
    select: {
      id: true,
      name: true,
      season: { select: { name: true, year: true } },
      ageCategory: { select: { name: true } },
      players: {
        where: { status: { in: [CompetitionPlayerStatus.APPROVED, CompetitionPlayerStatus.ACTIVE] } },
        select: {
          id: true,
          clubId: true,
          playerProfile: { select: { id: true, fullName: true, photoUrl: true } },
          competitionClub: { select: { club: { select: { name: true } } } },
        },
      },
    },
  });
  if (!competition) return null;

  let matches: Array<{
    id: string;
    players: Array<{ competitionPlayerId: string; appeared: boolean }>;
    events: Array<{
      eventType: MatchEventType;
      playerMatchId: string | null;
      assistMatchPlayerId: string | null;
      player: { competitionPlayerId: string } | null;
      assistPlayer: { competitionPlayerId: string } | null;
    }>;
  }>;
  try {
    matches = await prisma.matches.findMany({
      where: {
        competitionId,
        OR: [{ status: MatchStatus.FINISHED }, { status: MatchStatus.APPROVED }],
        approvedAt: { not: null },
      },
      select: {
        id: true,
        players: { select: { competitionPlayerId: true, appeared: true } },
        events: {
          where: { deletedAt: null },
          select: {
            eventType: true,
            playerMatchId: true,
            assistMatchPlayerId: true,
            player: { select: { competitionPlayerId: true } },
            assistPlayer: { select: { competitionPlayerId: true } },
          },
        },
      },
    });
  } catch (error) {
    if (!isPendingMatchMigrationError(error)) throw error;
    matches = await prisma.matches.findMany({
      where: {
        competitionId,
        status: MatchStatus.APPROVED,
        approvedAt: { not: null },
      },
      select: {
        id: true,
        players: { select: { competitionPlayerId: true, appeared: true } },
        events: {
          select: {
            eventType: true,
            playerMatchId: true,
            assistMatchPlayerId: true,
            player: { select: { competitionPlayerId: true } },
            assistPlayer: { select: { competitionPlayerId: true } },
          },
        },
      },
    });
  }

  const stats = new Map(competition.players.map((registration) => [registration.id, {
    playerId: registration.playerProfile.id,
    name: registration.playerProfile.fullName,
    photoUrl: registration.playerProfile.photoUrl,
    clubName: registration.competitionClub.club.name,
    appearances: 0,
    goals: 0,
    assists: 0,
    yellowCards: 0,
    redCards: 0,
  }]));

  for (const match of matches) {
    for (const player of match.players) {
      if (!player.appeared) continue;
      const row = stats.get(player.competitionPlayerId);
      if (row) row.appearances += 1;
    }
    for (const event of match.events) {
      if (
        event.eventType === MatchEventType.GOAL ||
        event.eventType === MatchEventType.PENALTY_SCORED ||
        event.eventType === MatchEventType.PENALTY_GOAL
      ) {
        const playerId = event.player?.competitionPlayerId;
        if (playerId) {
          const row = stats.get(playerId);
          if (row) row.goals += 1;
        }
      }
      if (event.assistPlayer?.competitionPlayerId) {
        const row = stats.get(event.assistPlayer.competitionPlayerId);
        if (row) row.assists += 1;
      }
      if (event.eventType === MatchEventType.YELLOW_CARD && event.player?.competitionPlayerId) {
        const row = stats.get(event.player.competitionPlayerId);
        if (row) row.yellowCards += 1;
      }
      if (event.eventType === MatchEventType.RED_CARD && event.player?.competitionPlayerId) {
        const row = stats.get(event.player.competitionPlayerId);
        if (row) row.redCards += 1;
      }
    }
  }

  const rows = [...stats.values()].sort((left, right) =>
    right.goals - left.goals ||
    right.assists - left.assists ||
    right.appearances - left.appearances ||
    left.name.localeCompare(right.name, "id"),
  );
  return { competition, rows };
}
