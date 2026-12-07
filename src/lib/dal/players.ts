import "server-only";

import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCoachPlayerCandidateScopes } from "@/lib/coach-age-category-rules";
import { getActiveCoachAgeScopes, getPlayerCoachAgeCategoryNames, playerMatchesCoachAgeScope, type CoachAssignmentAgeScope } from "@/lib/coach-age-categories";
import { calculatePlayerAge } from "@/lib/player-age";
import { summarizePlayerDocuments } from "@/lib/player-document-summary";

const idSchema = z.string().uuid();
const MAX_SEARCH_LENGTH = 100;

async function playerAccessScope() {
  const user = await requireRole(UserRole.ADMIN, UserRole.COACH);
  if (user.role === UserRole.ADMIN) {
    return { user, clubIds: null as string[] | null, coachScopes: null as CoachAssignmentAgeScope[] | null };
  }

  const coachScopes = await getActiveCoachAgeScopes(prisma, user.id);
  const assignedScopes = coachScopes.filter((scope) => scope.ageCategories.length > 0);
  return {
    user,
    coachScopes: assignedScopes,
    clubIds: [...new Set(assignedScopes.map((assignment) => assignment.clubId))],
  };
}

export async function getPlayers(search?: string, profileStatus?: "active" | "archived" | "all") {
  const { user, clubIds, coachScopes } = await playerAccessScope();
  if (clubIds?.length === 0) return [];
  const query = search?.trim().slice(0, MAX_SEARCH_LENGTH) ?? "";
  const status = user.role === UserRole.ADMIN ? profileStatus ?? "all" : "active";
  const today = new Date();
  const candidateScopes = coachScopes ? getCoachPlayerCandidateScopes(coachScopes, today) : null;
  if (candidateScopes?.length === 0) return [];
  const conditions: Prisma.player_profilesWhereInput[] = [];
  if (candidateScopes) {
    conditions.push({
      OR: candidateScopes.map(({ clubId, birthDate }) => ({
        clubId,
        ...(birthDate ? { birthDate } : {}),
      })),
    });
  }
  if (query) {
    conditions.push({ OR: [
        { fullName: { contains: query, mode: "insensitive" as const } },
        { school: { contains: query, mode: "insensitive" as const } },
        { club: { name: { contains: query, mode: "insensitive" as const } } },
      ] });
  }
  const where = {
    ...(clubIds ? { clubId: { in: clubIds } } : {}),
    ...(status !== "all" ? { isActive: status === "active" } : {}),
    ...(conditions.length ? { AND: conditions } : {}),
  } satisfies Prisma.player_profilesWhereInput;
  const commonSelect = {
    id: true,
    fullName: true,
    photoUrl: true,
    birthDate: true,
    clubId: true,
    position: true,
    jerseyNumber: true,
    isActive: true,
    club: { select: { id: true, name: true } },
  } satisfies Prisma.player_profilesSelect;
  const players = await prisma.player_profiles.findMany({
    where,
    orderBy: { fullName: "asc" },
    select: {
      ...commonSelect,
      nis: true,
      nisn: true,
      user: { select: { isActive: true } },
      invitations: { orderBy: { createdAt: "desc" }, take: 1, select: { expiresAt: true, acceptedAt: true, revokedAt: true } },
      documents: { where: { deletedAt: null }, orderBy: { createdAt: "desc" }, select: { type: true, status: true, createdAt: true } },
    },
  });

  return players
    .filter((player) => !coachScopes || playerMatchesCoachAgeScope(player, coachScopes, today))
    .map((player) => ({
      ...player,
      age: calculatePlayerAge(player.birthDate, today),
      ageCategories: coachScopes ? getPlayerCoachAgeCategoryNames(player, coachScopes, today) : [],
      documentSummary: summarizePlayerDocuments(player.documents),
    }));
}

export async function getPlayerById(id: string) {
  const { clubIds, coachScopes } = await playerAccessScope();
  if (!idSchema.safeParse(id).success) return null;
  const today = new Date();
  const candidateScopes = coachScopes ? getCoachPlayerCandidateScopes(coachScopes, today) : null;
  if (candidateScopes?.length === 0) return null;
  const player = await prisma.player_profiles.findFirst({
    where: {
      id,
      ...(clubIds ? { clubId: { in: clubIds }, isActive: true } : {}),
      ...(candidateScopes ? { OR: candidateScopes.map(({ clubId, birthDate }) => ({
        clubId,
        ...(birthDate ? { birthDate } : {}),
      })) } : {}),
    },
    orderBy: { fullName: "asc" },
    select: {
      id: true, fullName: true, photoUrl: true, birthDate: true, position: true, jerseyNumber: true, nis: true, nisn: true, isActive: true,
      school: true, address: true, guardianName: true, guardianPhone: true, clubId: true, createdAt: true,
      club: { select: { id: true, name: true } },
      user: { select: { id: true, email: true, isActive: true } },
      invitations: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true, expiresAt: true, acceptedAt: true, revokedAt: true } },
      registrations: { orderBy: { registeredAt: "desc" }, select: { status: true, jerseyNumber: true, competition: { select: { name: true, season: { select: { name: true } }, ageCategory: { select: { name: true } } } } } },
      documents: { where: { deletedAt: null }, orderBy: { createdAt: "desc" }, select: { id: true, type: true, contentType: true, sizeBytes: true, createdAt: true, status: true, reviewNote: true, reviewedAt: true, coachCheckedAt: true } },
    },
  });

  if (!player || (coachScopes && !playerMatchesCoachAgeScope(player, coachScopes, today))) return null;
  return { ...player, age: calculatePlayerAge(player.birthDate, today), documentSummary: summarizePlayerDocuments(player.documents) };
}

export async function getPlayerClubs(options: { includeInactive?: boolean } = {}) {
  const { clubIds } = await playerAccessScope();
  if (clubIds?.length === 0) return [];
  return prisma.clubs.findMany({
    where: { ...(options.includeInactive ? {} : { isActive: true }), ...(clubIds ? { id: { in: clubIds } } : {}) },
    orderBy: { name: "asc" }, select: { id: true, name: true },
  });
}

export async function getOwnPlayerProfile() {
  const user = await requireRole(UserRole.PLAYER);
  const profile = await prisma.player_profiles.findFirst({
    where: { userId: user.id, isActive: true },
    select: {
      id: true, fullName: true, birthDate: true, photoUrl: true, school: true, address: true,
      guardianName: true, guardianPhone: true, nis: true, nisn: true,
      club: { select: { name: true } },
      documents: {
        where: { deletedAt: null }, orderBy: { createdAt: "desc" },
        select: { id: true, type: true, contentType: true, sizeBytes: true, createdAt: true, status: true, reviewNote: true, reviewedAt: true, coachCheckedAt: true },
      },
    },
  });
  return profile ? { ...profile, accountEmail: user.email ?? null } : null;
}

export async function getCoachDashboardData() {
  const coach = await requireRole(UserRole.COACH);
  const [assignments, coachScopes] = await Promise.all([
    prisma.coach_assignments.findMany({
      where: { endedAt: null, coach: { userId: coach.id } },
      select: { club: { select: { id: true, name: true, logoUrl: true, isActive: true } }, role: true },
      orderBy: { club: { name: "asc" } },
    }),
    getActiveCoachAgeScopes(prisma, coach.id),
  ]);
  const clubs = [...new Map(assignments.filter(({ club }) => club.isActive).map(({ club }) => [club.id, {
    id: club.id,
    name: club.name,
    logoUrl: club.logoUrl,
  }])).values()];
  const assignedScopes = coachScopes.filter((scope) => scope.ageCategories.length > 0);
  const today = new Date();
  const candidateScopes = getCoachPlayerCandidateScopes(assignedScopes, today);
  const assignmentWarning = assignments.length > 1
    ? "Terdapat lebih dari satu penugasan aktif. Akses pemain dinonaktifkan sampai Admin meninjau penugasan."
    : assignments.length === 1 && !assignments[0].club.isActive
      ? "Klub penugasan tidak aktif. Hubungi Admin untuk memeriksa penugasan."
      : assignments.length === 1 && candidateScopes.length === 0
        ? "Penugasan belum memiliki kategori usia valid. Hubungi Admin untuk memilih kategori; akses pemain belum diberikan."
        : null;
  if (!candidateScopes.length) return { clubs, playerCount: 0, documentsToCheck: 0, assignmentWarning };

  const players = await prisma.player_profiles.findMany({
    where: {
      isActive: true,
      OR: candidateScopes.map(({ clubId, birthDate }) => ({
        clubId,
        ...(birthDate ? { birthDate } : {}),
      })),
    },
    select: { id: true, clubId: true, birthDate: true },
  });
  const eligiblePlayerIds = players
    .filter((player) => playerMatchesCoachAgeScope(player, assignedScopes, today))
    .map(({ id }) => id);
  if (!eligiblePlayerIds.length) return { clubs, playerCount: 0, documentsToCheck: 0, assignmentWarning };

  const documentsToCheck = await prisma.player_documents.count({
    where: {
      playerId: { in: eligiblePlayerIds },
      deletedAt: null,
      status: "PENDING",
      coachCheckedAt: null,
    },
  });
  return { clubs, playerCount: eligiblePlayerIds.length, documentsToCheck, assignmentWarning };
}

