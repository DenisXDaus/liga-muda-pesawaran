import "server-only";

import { z } from "zod";
import { CompetitionStatus, RegistrationStatus, SeasonStatus, UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { getActiveCoachAgeScopes } from "@/lib/coach-age-categories";
import { getPlayerRegistrationMissingData } from "@/lib/competition-registration";
import { isAssignableAgeCategory } from "@/lib/coach-age-category-rules";
import { getPlayerAgeForCompetition, isCompetitionRegistrationOpen } from "@/lib/competition-rules";
import { prisma } from "@/lib/prisma";

const idSchema = z.string().uuid();
const MAX_SEARCH_LENGTH = 100;

async function getCoachScope() {
  const coach = await requireRole(UserRole.COACH);
  const scopes = await getActiveCoachAgeScopes(prisma, coach.id);
  if (scopes.length !== 1 || scopes[0].ageCategories.length === 0) {
    return { coach, scope: null };
  }
  const scope = scopes[0];
  const club = await prisma.clubs.findUnique({
    where: { id: scope.clubId },
    select: { id: true, name: true, city: true, logoUrl: true, isActive: true },
  });
  if (!club?.isActive) return { coach, scope: null, club: null };
  return { coach, scope, club };
}

export async function getCoachCompetitionList(search?: string) {
  const { scope, club } = await getCoachScope();
  if (!scope || !club) return { club: club ?? null, competitions: [], warning: "Penugasan klub atau kategori usia aktif tidak valid." };
  const query = search?.trim().slice(0, MAX_SEARCH_LENGTH) ?? "";
  const categoryIds = scope.ageCategories.flatMap((category) => category.id ? [category.id] : []);

  const competitions = await prisma.competitions.findMany({
    where: {
      ageCategoryId: { in: categoryIds },
      season: { status: { in: [SeasonStatus.PLANNED, SeasonStatus.ACTIVE] } },
      status: { in: [CompetitionStatus.REGISTRATION, CompetitionStatus.ACTIVE] },
      ...(query ? {
        OR: [
          { name: { contains: query, mode: "insensitive" } },
          { season: { name: { contains: query, mode: "insensitive" } } },
        ],
      } : {}),
    },
    orderBy: [{ season: { year: "desc" } }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      description: true,
      status: true,
      registrationStartAt: true,
      registrationEndAt: true,
      season: { select: { id: true, name: true, year: true, status: true } },
      ageCategory: { select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true } },
      clubs: {
        where: { clubId: club.id },
        select: { id: true, status: true, rejectionReason: true, registeredAt: true, _count: { select: { players: true } } },
      },
    },
  });

  const now = new Date();
  const visible = competitions.filter((competition) =>
    isAssignableAgeCategory(competition.ageCategory) &&
    scope.ageCategories.some((category) => category.code === competition.ageCategory.code),
  );
  return {
    club,
    competitions: visible.map((competition) => ({
      ...competition,
      registrationOpen: isCompetitionRegistrationOpen(
        competition.status,
        competition.season.status,
        competition.registrationStartAt,
        competition.registrationEndAt,
        now,
      ),
      clubEntry: competition.clubs[0] ?? null,
    })),
    warning: null,
  };
}

export async function getCoachCompetitionDetail(competitionId: string) {
  const { scope, club } = await getCoachScope();
  if (!scope || !club || !idSchema.safeParse(competitionId).success) return null;
  const competition = await prisma.competitions.findFirst({
    where: {
      id: competitionId,
      ageCategoryId: { in: scope.ageCategories.flatMap((category) => category.id ? [category.id] : []) },
    },
    select: {
      id: true,
      name: true,
      description: true,
      status: true,
      registrationStartAt: true,
      registrationEndAt: true,
      season: { select: { id: true, name: true, year: true, status: true, startDate: true, endDate: true } },
      ageCategory: { select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true } },
      clubs: {
        where: { clubId: club.id },
        select: {
          id: true,
          status: true,
          rejectionReason: true,
          registeredAt: true,
          players: {
            orderBy: { playerProfile: { fullName: "asc" } },
            select: {
              id: true,
              status: true,
              ageAtRegistration: true,
              jerseyNumber: true,
              rejectionReason: true,
              registeredAt: true,
              playerProfile: { select: { id: true, fullName: true, photoUrl: true, position: true } },
            },
          },
        },
      },
    },
  });
  if (!competition) return null;
  const now = new Date();
  return {
    ...competition,
    club,
    clubEntry: competition.clubs[0] ?? null,
    registrationOpen: isCompetitionRegistrationOpen(
      competition.status,
      competition.season.status,
      competition.registrationStartAt,
      competition.registrationEndAt,
      now,
    ),
  };
}

export async function getCoachCompetitionPlayers(
  competitionId: string,
  search?: string,
  filter: "all" | "eligible" | "ineligible" = "all",
) {
  const { scope, club } = await getCoachScope();
  if (!scope || !club || !idSchema.safeParse(competitionId).success) {
    return { open: false, club, players: [], competition: null };
  }
  const competition = await prisma.competitions.findFirst({
    where: {
      id: competitionId,
      ageCategoryId: { in: scope.ageCategories.flatMap((category) => category.id ? [category.id] : []) },
    },
    select: {
      id: true,
      name: true,
      seasonId: true,
      status: true,
      registrationStartAt: true,
      registrationEndAt: true,
      season: { select: { status: true } },
      ageCategory: { select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true } },
      clubs: {
        where: { clubId: club.id },
        select: { id: true, status: true },
      },
    },
  });
  if (!competition) return { open: false, club, players: [], competition: null };
  const clubEntry = competition.clubs[0];
  const now = new Date();
  const open = (!clubEntry ||
    clubEntry.status === RegistrationStatus.PENDING ||
    clubEntry.status === RegistrationStatus.APPROVED) &&
    isCompetitionRegistrationOpen(
      competition.status,
      competition.season.status,
      competition.registrationStartAt,
      competition.registrationEndAt,
      now,
    ) &&
    isAssignableAgeCategory(competition.ageCategory);

  const query = search?.trim().slice(0, MAX_SEARCH_LENGTH) ?? "";
  const [players, registered] = await Promise.all([
    prisma.player_profiles.findMany({
      where: {
        clubId: club.id,
        isActive: true,
        ...(query ? { OR: [
          { fullName: { contains: query, mode: "insensitive" } },
          { position: { contains: query, mode: "insensitive" } },
          { school: { contains: query, mode: "insensitive" } },
        ] } : {}),
      },
      orderBy: { fullName: "asc" },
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
        documents: {
          where: { deletedAt: null },
          orderBy: { createdAt: "desc" },
          select: { type: true, status: true, createdAt: true },
        },
      },
    }),
    prisma.competition_players.findMany({
      where: { seasonId: competition.seasonId },
      select: { playerProfileId: true, competitionId: true, status: true },
    }),
  ]);
  const registeredIds = new Set(registered.map(({ playerProfileId }) => playerProfileId));
  const mapped = players.map((player) => {
    const eligibility = getPlayerRegistrationMissingData(player, player.documents);
    const age = getPlayerAgeForCompetition(player.birthDate, now);
    const ageEligible = age !== null &&
      age >= competition.ageCategory.minAge &&
      age <= competition.ageCategory.maxAge;
    const missing = [...eligibility.missing];
    if (!ageEligible) missing.push(`Umur di luar rentang ${competition.ageCategory.minAge}–${competition.ageCategory.maxAge} tahun`);
    if (registeredIds.has(player.id)) missing.push("Sudah terdaftar pada musim ini");
    return {
      id: player.id,
      fullName: player.fullName,
      photoUrl: player.photoUrl,
      birthDate: player.birthDate,
      position: player.position,
      jerseyNumber: player.jerseyNumber,
      age,
      qualifyingDocumentCount: eligibility.qualifyingDocumentCount,
      eligible: missing.length === 0,
      missing,
    };
  });
  const filtered = mapped.filter((player) =>
    filter === "all" ||
    (filter === "eligible" && player.eligible) ||
    (filter === "ineligible" && !player.eligible),
  );
  return { open, club, players: filtered, competition: { id: competition.id, name: competition.name, ageCategory: competition.ageCategory } };
}
