import "server-only";

import { z } from "zod";
import { UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const MAX_SEARCH_LENGTH = 100;

export function normalizeClubSearch(value: string | undefined) {
  return value?.trim().slice(0, MAX_SEARCH_LENGTH) ?? "";
}

export async function getClubs(search: string | undefined, status: "active" | "inactive" | "all" = "all") {
  await requireRole(UserRole.ADMIN);

  const query = normalizeClubSearch(search);

  return prisma.clubs.findMany({
    where: {
      ...(status !== "all" ? { isActive: status === "active" } : {}),
      ...(query ? { OR: [
            { name: { contains: query, mode: "insensitive" } },
            { city: { contains: query, mode: "insensitive" } },
          ] } : {}),
    },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      logoUrl: true,
      city: true,
      isActive: true,
      _count: {
        select: {
          players: true,
          assignments: true,
          entries: true,
        },
      },
    },
  });
}

export async function getClubById(id: string) {
  await requireRole(UserRole.ADMIN);

  if (!z.string().uuid().safeParse(id).success) {
    return null;
  }

  return prisma.clubs.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      logoUrl: true,
      city: true,
      description: true,
      isActive: true,
      createdAt: true,
      assignments: {
        orderBy: { startedAt: "desc" },
        select: {
          coachId: true,
          role: true,
          startedAt: true,
          endedAt: true,
          coach: {
            select: {
              user: {
                select: { fullName: true },
              },
            },
          },
        },
      },
      players: {
        orderBy: { fullName: "asc" },
        select: {
          id: true,
          fullName: true,
          position: true,
          jerseyNumber: true,
          registrations: {
            orderBy: { registeredAt: "desc" },
            select: {
              status: true,
              competition: {
                select: {
                  name: true,
                  ageCategory: { select: { name: true } },
                  season: { select: { name: true } },
                },
              },
            },
          },
        },
      },
      entries: {
        orderBy: { registeredAt: "desc" },
        select: {
          id: true,
          status: true,
          competition: {
            select: {
              id: true,
              name: true,
              ageCategory: { select: { name: true } },
              season: { select: { name: true } },
            },
          },
        },
      },
    },
  });
}
