import "server-only";

import { z } from "zod";
import { UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAssignableAgeCategories } from "@/lib/coach-age-categories";

const idSchema = z.string().uuid();
const MAX_SEARCH_LENGTH = 100;

export async function getCoaches(search?: string, status: "active" | "inactive" | "all" = "all") {
  await requireRole(UserRole.ADMIN);
  const query = search?.trim().slice(0, MAX_SEARCH_LENGTH) ?? "";

  return prisma.coach_profiles.findMany({
    where: query || status !== "all" ? { user: { is: {
      ...(status !== "all" ? { isActive: status === "active" } : {}),
      ...(query ? { OR: [
        { fullName: { contains: query, mode: "insensitive" } },
        { email: { contains: query, mode: "insensitive" } },
      ] } : {}),
    } } } : undefined,
    orderBy: { user: { fullName: "asc" } },
    select: {
      id: true,
      phone: true,
      user: { select: { id: true, fullName: true, email: true, isActive: true } },
      assignments: {
        where: { endedAt: null },
        orderBy: { startedAt: "desc" },
        select: {
          id: true,
          role: true,
          startedAt: true,
          ageCategories: { select: { ageCategory: { select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true } } } },
          club: { select: { id: true, name: true } },
        },
      },
    },
  });
}

export async function getCoachById(id: string) {
  await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return null;

  return prisma.coach_profiles.findUnique({
    where: { id },
    select: {
      id: true,
      phone: true,
      createdAt: true,
      user: { select: { id: true, fullName: true, email: true, isActive: true, createdAt: true } },
      assignments: {
        orderBy: { startedAt: "desc" },
        select: {
          id: true,
          role: true,
          startedAt: true,
          endedAt: true,
          ageCategories: { select: { ageCategory: { select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true } } } },
          club: { select: { id: true, name: true, players: { where: { isActive: true }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true } } } },
        },
      },
    },
  });
}

export async function getActiveClubOptions() {
  await requireRole(UserRole.ADMIN);
  return prisma.clubs.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

export async function getCoachAgeCategories() {
  await requireRole(UserRole.ADMIN);
  return getAssignableAgeCategories(prisma);
}

export async function getOwnCoachProfile() {
  const coach = await requireRole(UserRole.COACH);
  return prisma.coach_profiles.findUnique({
    where: { userId: coach.id },
    select: { id: true, phone: true, user: { select: { fullName: true, email: true } } },
  });
}

