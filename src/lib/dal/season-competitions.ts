import "server-only";

import { z } from "zod";
import {
  CompetitionStatus,
  RegistrationStatus,
  SeasonStatus,
  UserRole,
} from "@/generated/prisma/enums";
import { getPlayerAgeForCompetition, isCompetitionRegistrationOpen, isPlayerWithinAgeCategory } from "@/lib/competition-rules";
import { isAssignableAgeCategory } from "@/lib/coach-age-category-rules";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const idSchema = z.string().uuid();
const MAX_SEARCH_LENGTH = 100;

export async function getSeasons(search?: string, status: SeasonStatus | "ALL" = "ALL") {
  await requireRole(UserRole.ADMIN);
  const query = search?.trim().slice(0, MAX_SEARCH_LENGTH) ?? "";
  return prisma.seasons.findMany({
    where: {
      ...(status !== "ALL" ? { status } : {}),
      ...(query ? { name: { contains: query, mode: "insensitive" } } : {}),
    },
    orderBy: [{ year: "desc" }, { startDate: "desc" }],
    select: {
      id: true,
      name: true,
      year: true,
      startDate: true,
      endDate: true,
      status: true,
      _count: { select: { competitions: true, registrations: true } },
    },
  });
}

export async function getSeasonById(id: string) {
  await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return null;
  return prisma.seasons.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      year: true,
      startDate: true,
      endDate: true,
      status: true,
      createdAt: true,
      competitions: {
        orderBy: [{ name: "asc" }],
        select: {
          id: true,
          name: true,
          status: true,
          ageCategory: { select: { name: true, code: true } },
          _count: { select: { clubs: true, players: true } },
        },
      },
      _count: { select: { registrations: true } },
    },
  });
}

export async function getCompetitions(
  search?: string,
  status: CompetitionStatus | "ALL" = "ALL",
  seasonId?: string,
) {
  await requireRole(UserRole.ADMIN);
  const query = search?.trim().slice(0, MAX_SEARCH_LENGTH) ?? "";
  return prisma.competitions.findMany({
    where: {
      ...(status !== "ALL" ? { status } : {}),
      ...(seasonId && idSchema.safeParse(seasonId).success ? { seasonId } : {}),
      ...(query ? { OR: [
        { name: { contains: query, mode: "insensitive" } },
        { season: { name: { contains: query, mode: "insensitive" } } },
        { ageCategory: { name: { contains: query, mode: "insensitive" } } },
      ] } : {}),
    },
    orderBy: [{ season: { year: "desc" } }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      status: true,
      matchSystem: true,
      registrationStartAt: true,
      registrationEndAt: true,
      season: { select: { id: true, name: true, year: true, status: true } },
      ageCategory: { select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true } },
      _count: { select: { clubs: true, players: true, matches: true } },
    },
  });
}

export async function getCompetitionById(id: string) {
  await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return null;
  return prisma.competitions.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      description: true,
      status: true,
      matchSystem: true,
      registrationStartAt: true,
      registrationEndAt: true,
      seasonId: true,
      ageCategoryId: true,
      season: { select: { id: true, name: true, year: true, status: true, startDate: true, endDate: true } },
      ageCategory: { select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true } },
      clubs: {
        orderBy: [{ registeredAt: "asc" }],
        select: {
          id: true,
          status: true,
          rejectionReason: true,
          reviewedAt: true,
          registeredAt: true,
          club: {
            select: {
              id: true,
              name: true,
              logoUrl: true,
              city: true,
              isActive: true,
              _count: { select: { players: { where: { isActive: true } } } },
            },
          },
          _count: { select: { players: true, homeMatches: true, awayMatches: true } },
        },
      },
      players: {
        orderBy: [{ competitionClub: { club: { name: "asc" } } }, { playerProfile: { fullName: "asc" } }],
        select: {
          id: true,
          ageAtRegistration: true,
          jerseyNumber: true,
          status: true,
          rejectionReason: true,
          reviewedAt: true,
          registeredAt: true,
          competitionClub: { select: { club: { select: { id: true, name: true } } } },
          playerProfile: {
            select: {
              id: true,
              fullName: true,
              photoUrl: true,
              birthDate: true,
              position: true,
              jerseyNumber: true,
              school: true,
              address: true,
              guardianName: true,
              guardianPhone: true,
              clubId: true,
              isActive: true,
              documents: {
                where: { deletedAt: null },
                orderBy: { createdAt: "desc" },
                select: { type: true, status: true, createdAt: true },
              },
            },
          },
        },
      },
      _count: { select: { matches: true, standings: true, adjustments: true } },
    },
  });
}

export async function getCompetitionFormOptions(competitionId?: string) {
  await requireRole(UserRole.ADMIN);
  const current = competitionId && idSchema.safeParse(competitionId).success
    ? await prisma.competitions.findUnique({
      where: { id: competitionId },
      select: {
        id: true,
        seasonId: true,
        ageCategoryId: true,
        season: { select: { id: true, name: true, year: true, status: true } },
        ageCategory: { select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true } },
      },
    })
    : null;
  const [seasons, categories] = await Promise.all([
    prisma.seasons.findMany({
      where: { status: { in: [SeasonStatus.PLANNED, SeasonStatus.ACTIVE] } },
      orderBy: [{ year: "desc" }, { startDate: "desc" }],
      select: { id: true, name: true, year: true, status: true },
    }),
    prisma.age_categories.findMany({
      where: { isActive: true },
      orderBy: [{ minAge: "asc" }, { name: "asc" }],
      select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true },
    }),
  ]);
  const validCategories: typeof categories = categories.filter(isAssignableAgeCategory);
  if (current?.season.status === SeasonStatus.COMPLETED || current?.season.status === SeasonStatus.CANCELLED) {
    seasons.push(current.season);
  }
  if (current && !validCategories.some(({ id }) => id === current.ageCategory.id)) {
    validCategories.push(current.ageCategory);
  }
  return { current, seasons, categories: validCategories };
}

export async function getCompetitionClubOptions(competitionId: string) {
  await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(competitionId).success) return [];
  const existing = await prisma.competition_clubs.findMany({
    where: { competitionId },
    select: { clubId: true },
  });
  const clubs = await prisma.clubs.findMany({
    where: { isActive: true, id: { notIn: existing.map(({ clubId }) => clubId) } },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      city: true,
      _count: { select: { players: { where: { isActive: true } } } },
    },
  });
  return clubs.map((club) => ({
    id: club.id,
    name: club.name,
    city: club.city,
    activePlayerCount: club._count.players,
  }));
}

export async function getEligiblePlayersForCompetition(competitionId: string, now = new Date()) {
  await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(competitionId).success) return { open: false, players: [] };
  const competition = await prisma.competitions.findUnique({
    where: { id: competitionId },
    select: {
      status: true,
      registrationStartAt: true,
      registrationEndAt: true,
      seasonId: true,
      season: { select: { status: true } },
      ageCategory: { select: { minAge: true, maxAge: true, isActive: true, code: true } },
      clubs: { where: { status: RegistrationStatus.APPROVED }, select: { clubId: true } },
    },
  });
  if (!competition) return { open: false, players: [] };
  const open = isCompetitionRegistrationOpen(
    competition.status,
    competition.season.status,
    competition.registrationStartAt,
    competition.registrationEndAt,
    now,
  );
  if (!open || !isAssignableAgeCategory(competition.ageCategory) || !competition.clubs.length) {
    return { open, players: [] };
  }
  const clubIds = competition.clubs.map(({ clubId }) => clubId);
  const registeredIds = await prisma.competition_players.findMany({
    where: { seasonId: competition.seasonId },
    select: { playerProfileId: true },
  });
  const registered = new Set(registeredIds.map(({ playerProfileId }) => playerProfileId));
  const candidates = await prisma.player_profiles.findMany({
    where: { clubId: { in: clubIds }, isActive: true },
    orderBy: [{ club: { name: "asc" } }, { fullName: "asc" }],
    select: { id: true, fullName: true, birthDate: true, jerseyNumber: true, club: { select: { name: true } } },
  });
  return {
    open,
    players: candidates.flatMap((player) => {
      if (registered.has(player.id) || !isPlayerWithinAgeCategory(player.birthDate, competition.ageCategory.minAge, competition.ageCategory.maxAge, now)) return [];
      const age = getPlayerAgeForCompetition(player.birthDate, now);
      return age === null ? [] : [{ ...player, age }];
    }),
  };
}
