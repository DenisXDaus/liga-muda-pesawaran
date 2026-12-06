import "server-only";

import { z } from "zod";
import { UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const idSchema = z.string().uuid();
const MAX_SEARCH_LENGTH = 100;

async function playerAccessScope() {
  const user = await requireRole(UserRole.ADMIN, UserRole.COACH);
  if (user.role === UserRole.ADMIN) return { user, clubIds: null as string[] | null };

  const profile = await prisma.coach_profiles.findUnique({
    where: { userId: user.id },
    select: { assignments: { where: { endedAt: null, club: { isActive: true } }, select: { clubId: true } } },
  });
  return { user, clubIds: [...new Set(profile?.assignments.map((assignment) => assignment.clubId) ?? [])] };
}

export async function getPlayers(search?: string, profileStatus?: "active" | "archived" | "all") {
  const { user, clubIds } = await playerAccessScope();
  const query = search?.trim().slice(0, MAX_SEARCH_LENGTH) ?? "";
  const status = user.role === UserRole.ADMIN ? profileStatus ?? "all" : "active";
  return prisma.player_profiles.findMany({
    where: {
      ...(clubIds ? { clubId: { in: clubIds } } : {}),
      ...(status !== "all" ? { isActive: status === "active" } : {}),
      ...(query ? { OR: [
        { fullName: { contains: query, mode: "insensitive" as const } },
        { school: { contains: query, mode: "insensitive" as const } },
        { club: { name: { contains: query, mode: "insensitive" as const } } },
      ] } : {}),
    },
    orderBy: { fullName: "asc" },
    select: {
      id: true, fullName: true, photoUrl: true, birthDate: true, position: true, jerseyNumber: true, nis: true, nisn: true, isActive: true,
      club: { select: { id: true, name: true } },
      user: { select: { isActive: true } },
      invitations: { orderBy: { createdAt: "desc" }, take: 1, select: { expiresAt: true, acceptedAt: true, revokedAt: true } },
    },
  });
}

export async function getPlayerById(id: string) {
  const { clubIds } = await playerAccessScope();
  if (!idSchema.safeParse(id).success) return null;
  return prisma.player_profiles.findFirst({
    where: { id, ...(clubIds ? { clubId: { in: clubIds }, isActive: true } : {}) },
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
}

export async function getPlayerClubs(options: { includeInactive?: boolean } = {}) {
  const { clubIds } = await playerAccessScope();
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
  const assignments = await prisma.coach_assignments.findMany({
    where: { endedAt: null, club: { isActive: true }, coach: { userId: coach.id } },
    select: { club: { select: { id: true, name: true, logoUrl: true } }, role: true },
    orderBy: { club: { name: "asc" } },
  });
  const clubs = [...new Map(assignments.map(({ club }) => [club.id, club])).values()];
  const clubIds = clubs.map(({ id }) => id);
  if (!clubIds.length) return { clubs, playerCount: 0, documentsToCheck: 0 };

  const [playerCount, documentsToCheck] = await Promise.all([
    prisma.player_profiles.count({ where: { clubId: { in: clubIds }, isActive: true } }),
    prisma.player_documents.count({
      where: {
        deletedAt: null,
        status: "PENDING",
        coachCheckedAt: null,
        player: { clubId: { in: clubIds }, isActive: true },
      },
    }),
  ]);
  return { clubs, playerCount, documentsToCheck };
}

