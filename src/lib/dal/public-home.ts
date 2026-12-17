import "server-only";

import {
  CompetitionStatus,
  MatchStatus,
  NewsStatus,
  RegistrationStatus,
} from "@/generated/prisma/enums";
import { isAssignableAgeCategory } from "@/lib/coach-age-category-rules";
import { getCompetitionPlayerStats } from "@/lib/dal/matches";
import { isMissingMatchStatusEnumValueError } from "@/lib/match-rules";
import { prisma } from "@/lib/prisma";
import { calculateStandings } from "@/lib/standings-rules";

const listedCompetitionStatuses = [
  CompetitionStatus.REGISTRATION,
  CompetitionStatus.ACTIVE,
  CompetitionStatus.COMPLETED,
];

function buildApprovedResultWhere(includeExtendedMatchStatuses: boolean) {
  return {
    ...(includeExtendedMatchStatuses
      ? {
          OR: [
            { status: MatchStatus.APPROVED },
            { status: MatchStatus.FINISHED },
          ],
        }
      : { status: MatchStatus.APPROVED }),
    approvedAt: { not: null },
    homeScore: { not: null },
    awayScore: { not: null },
  };
}

function loadPublicMatchSections(now: Date, includeExtendedMatchStatuses: boolean) {
  const approvedResultWhere = buildApprovedResultWhere(includeExtendedMatchStatuses);

  return Promise.all([
    prisma.matches.count({
      where: {
        competition: { status: { in: listedCompetitionStatuses } },
        OR: includeExtendedMatchStatuses
          ? [
              { status: MatchStatus.SCHEDULED },
              { status: MatchStatus.UPCOMING },
              { status: MatchStatus.APPROVED, approvedAt: { not: null }, homeScore: { not: null }, awayScore: { not: null } },
              { status: MatchStatus.FINISHED, approvedAt: { not: null }, homeScore: { not: null }, awayScore: { not: null } },
            ]
          : [
              { status: MatchStatus.SCHEDULED },
              { status: MatchStatus.APPROVED, approvedAt: { not: null }, homeScore: { not: null }, awayScore: { not: null } },
            ],
      },
    }),
    prisma.matches.findMany({
      where: {
        ...(includeExtendedMatchStatuses
          ? {
              OR: [
                { status: MatchStatus.LIVE },
                { status: MatchStatus.HALFTIME },
                { status: MatchStatus.IN_PROGRESS },
              ],
            }
          : { status: MatchStatus.IN_PROGRESS }),
        competition: {
          status: CompetitionStatus.ACTIVE,
        },
      },
      orderBy: [{ kickoffAt: "asc" }, { id: "asc" }],
      take: 4,
      select: {
        id: true,
        status: true,
        kickoffAt: true,
        venue: true,
        homeScore: true,
        awayScore: true,
        homeEntry: { select: { club: { select: { name: true, logoUrl: true } } } },
        awayEntry: { select: { club: { select: { name: true, logoUrl: true } } } },
        competition: {
          select: {
            name: true,
            ageCategory: { select: { name: true } },
          },
        },
      },
    }),
    prisma.matches.findMany({
      where: {
        ...(includeExtendedMatchStatuses
          ? { OR: [{ status: MatchStatus.SCHEDULED }, { status: MatchStatus.UPCOMING }] }
          : { status: MatchStatus.SCHEDULED }),
        kickoffAt: { gte: now },
        competition: {
          status: { in: [CompetitionStatus.REGISTRATION, CompetitionStatus.ACTIVE] },
        },
      },
      orderBy: { kickoffAt: "asc" },
      take: 3,
      select: {
        id: true,
        kickoffAt: true,
        venue: true,
        homeEntry: { select: { club: { select: { name: true, logoUrl: true } } } },
        awayEntry: { select: { club: { select: { name: true, logoUrl: true } } } },
        competition: {
          select: {
            name: true,
            ageCategory: { select: { name: true } },
          },
        },
      },
    }),
    prisma.matches.findMany({
      where: {
        ...approvedResultWhere,
        competition: {
          status: {
            in: [CompetitionStatus.ACTIVE, CompetitionStatus.COMPLETED],
          },
        },
      },
      orderBy: [{ kickoffAt: "desc" }, { id: "asc" }],
      take: 3,
      select: {
        id: true,
        kickoffAt: true,
        homeScore: true,
        awayScore: true,
        homeEntry: { select: { club: { select: { name: true, logoUrl: true } } } },
        awayEntry: { select: { club: { select: { name: true, logoUrl: true } } } },
        competition: {
          select: {
            name: true,
            ageCategory: { select: { name: true } },
          },
        },
      },
    }),
    prisma.competitions.findFirst({
      where: { status: CompetitionStatus.ACTIVE },
      orderBy: [{ updatedAt: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        winPoints: true,
        drawPoints: true,
        lossPoints: true,
        ageCategory: { select: { name: true } },
        season: { select: { name: true } },
        clubs: {
          where: { status: RegistrationStatus.APPROVED },
          select: {
            id: true,
            club: { select: { id: true, name: true, logoUrl: true } },
          },
        },
        adjustments: {
          select: { competitionClubId: true, pointsDelta: true },
        },
        matches: {
          where: approvedResultWhere,
          select: {
            homeCompetitionClubId: true,
            awayCompetitionClubId: true,
            homeScore: true,
            awayScore: true,
          },
        },
      },
    }),
  ]);
}

async function loadPublicMatchSectionsWithFallback(now: Date) {
  try {
    return await loadPublicMatchSections(now, true);
  } catch (error) {
    if (isMissingMatchStatusEnumValueError(error)) {
      return loadPublicMatchSections(now, false);
    }
    throw error;
  }
}

export async function getPublicHomeData() {
  const now = new Date();

  const [
    activeCompetitionCount,
    clubCount,
    categoryRecords,
    competitions,
    clubs,
    news,
    [matchCount, liveMatches, upcomingMatches, recentResults, activeCompetition],
  ] = await Promise.all([
    prisma.competitions.count({ where: { status: CompetitionStatus.ACTIVE } }),
    prisma.clubs.count({ where: { isActive: true } }),
    prisma.age_categories.findMany({
      where: { isActive: true },
      orderBy: [{ minAge: "asc" }, { code: "asc" }, { name: "asc" }],
      select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true },
    }),
    prisma.competitions.findMany({
      where: { status: { in: listedCompetitionStatuses } },
      orderBy: [{ updatedAt: "desc" }, { name: "asc" }],
      take: 4,
      select: {
        id: true,
        name: true,
        status: true,
        season: { select: { name: true, year: true } },
        ageCategory: { select: { name: true } },
        clubs: {
          where: { status: RegistrationStatus.APPROVED },
          select: { id: true },
        },
      },
    }),
    prisma.clubs.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      take: 6,
      select: { id: true, name: true, logoUrl: true, city: true },
    }),
    prisma.news.findMany({
      where: {
        status: NewsStatus.PUBLISHED,
        publishedAt: { lte: now },
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 3,
      select: { id: true, title: true, body: true, slug: true, publishedAt: true },
    }),
    loadPublicMatchSectionsWithFallback(now),
  ]);

  const ageCategories = categoryRecords
    .filter(isAssignableAgeCategory)
    .map(({ id, name, code, minAge, maxAge }) => ({ id, name, code: code.trim().toUpperCase(), minAge, maxAge }));
  const standings = activeCompetition
    ? buildApprovedStandings(activeCompetition)
    : [];
  const topScorersData = activeCompetition
    ? await getCompetitionPlayerStats(activeCompetition.id)
    : null;
  const topScorers = topScorersData
    ? topScorersData.rows.filter((row) => row.goals > 0).slice(0, 5)
    : [];

  return {
    stats: {
      activeCompetitions: activeCompetitionCount,
      clubs: clubCount,
      matches: matchCount,
      ageCategories: ageCategories.length,
    },
    ageCategories,
    competitions: competitions.map(({ clubs: entries, ...competition }) => ({
      ...competition,
      approvedClubCount: entries.length,
    })),
    clubs,
    liveMatches,
    upcomingMatches,
    recentResults,
    topScorers: activeCompetition
      ? {
          competitionId: activeCompetition.id,
          competitionName: activeCompetition.name,
          ageCategoryName: activeCompetition.ageCategory.name,
          rows: topScorers,
        }
      : null,
    news: news.map(({ body, ...item }) => ({
      ...item,
      excerpt: createExcerpt(body),
    })),
    standings: activeCompetition
      ? {
          competitionId: activeCompetition.id,
          competitionName: activeCompetition.name,
          ageCategoryName: activeCompetition.ageCategory.name,
          seasonName: activeCompetition.season.name,
          rows: standings,
        }
      : null,
  };
}

type ActiveCompetitionStandingsSource = {
  winPoints: number;
  drawPoints: number;
  lossPoints: number;
  clubs: Array<{ id: string; club: { id: string; name: string; logoUrl: string | null } }>;
  adjustments: Array<{ competitionClubId: string; pointsDelta: number }>;
  matches: Array<{
    homeCompetitionClubId: string;
    awayCompetitionClubId: string;
    homeScore: number | null;
    awayScore: number | null;
  }>;
};

function buildApprovedStandings(competition: ActiveCompetitionStandingsSource) {
  return calculateStandings({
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
}

function createExcerpt(body: string) {
  const text = body.replace(/[#*_`>]/g, " ").replace(/\s+/g, " ").trim();
  return text.length > 180 ? `${text.slice(0, 177).trimEnd()}…` : text;
}
