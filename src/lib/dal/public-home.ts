import "server-only";

import {
  CompetitionStatus,
  MatchStatus,
  NewsStatus,
  RegistrationStatus,
} from "@/generated/prisma/enums";
import { isAssignableAgeCategory } from "@/lib/coach-age-category-rules";
import { prisma } from "@/lib/prisma";

const listedCompetitionStatuses = [
  CompetitionStatus.REGISTRATION,
  CompetitionStatus.ACTIVE,
  CompetitionStatus.COMPLETED,
];

const approvedResultWhere = {
  status: MatchStatus.APPROVED,
  approvedAt: { not: null },
  homeScore: { not: null },
  awayScore: { not: null },
};

export async function getPublicHomeData() {
  const now = new Date();

  const [
    activeCompetitionCount,
    clubCount,
    matchCount,
    categoryRecords,
    competitions,
    clubs,
    upcomingMatches,
    recentResults,
    news,
    activeCompetition,
  ] = await Promise.all([
    prisma.competitions.count({ where: { status: CompetitionStatus.ACTIVE } }),
    prisma.clubs.count({ where: { isActive: true } }),
    prisma.matches.count({
      where: {
        competition: { status: { in: listedCompetitionStatuses } },
        OR: [
          { status: MatchStatus.SCHEDULED },
          { ...approvedResultWhere },
        ],
      },
    }),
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
    prisma.matches.findMany({
      where: {
        status: MatchStatus.SCHEDULED,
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
        homeEntry: { select: { club: { select: { name: true } } } },
        awayEntry: { select: { club: { select: { name: true } } } },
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
        homeEntry: { select: { club: { select: { name: true } } } },
        awayEntry: { select: { club: { select: { name: true } } } },
        competition: {
          select: {
            name: true,
            ageCategory: { select: { name: true } },
          },
        },
      },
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
            club: { select: { id: true, name: true } },
          },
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

  const ageCategories = categoryRecords
    .filter(isAssignableAgeCategory)
    .map(({ id, name, code, minAge, maxAge }) => ({ id, name, code: code.trim().toUpperCase(), minAge, maxAge }));
  const standings = activeCompetition
    ? buildApprovedStandings(activeCompetition)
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
    upcomingMatches,
    recentResults,
    news: news.map(({ body, ...item }) => ({
      ...item,
      excerpt: createExcerpt(body),
    })),
    standings: activeCompetition
      ? {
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
  clubs: Array<{ id: string; club: { id: string; name: string } }>;
  matches: Array<{
    homeCompetitionClubId: string;
    awayCompetitionClubId: string;
    homeScore: number | null;
    awayScore: number | null;
  }>;
};

function buildApprovedStandings(competition: ActiveCompetitionStandingsSource) {
  const table = new Map(
    competition.clubs.map((entry) => [
      entry.id,
      {
        id: entry.id,
        clubName: entry.club.name,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        points: 0,
      },
    ]),
  );

  for (const match of competition.matches) {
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
      home.points += competition.winPoints;
      away.points += competition.lossPoints;
    } else if (match.homeScore < match.awayScore) {
      away.won += 1;
      home.lost += 1;
      away.points += competition.winPoints;
      home.points += competition.lossPoints;
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += competition.drawPoints;
      away.points += competition.drawPoints;
    }
  }

  return [...table.values()]
    .sort((left, right) =>
      right.points - left.points ||
      right.goalsFor - left.goalsFor ||
      right.goalsAgainst - left.goalsAgainst ||
      left.clubName.localeCompare(right.clubName, "id"),
    )
    .map((row, index) => ({ ...row, position: index + 1 }));
}

function createExcerpt(body: string) {
  const text = body.replace(/[#*_`>]/g, " ").replace(/\s+/g, " ").trim();
  return text.length > 180 ? `${text.slice(0, 177).trimEnd()}…` : text;
}
