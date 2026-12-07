import "server-only";

import { z } from "zod";
import { UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const idSchema = z.string().uuid();
const MAX_SEARCH_LENGTH = 100;

export async function getAgeCategories(
  search?: string,
  status: "active" | "inactive" | "all" = "all",
) {
  await requireRole(UserRole.ADMIN);
  const query = search?.trim().slice(0, MAX_SEARCH_LENGTH) ?? "";

  return prisma.age_categories.findMany({
    where: {
      ...(status !== "all" ? { isActive: status === "active" } : {}),
      ...(query ? { OR: [
        { name: { contains: query, mode: "insensitive" as const } },
        { code: { contains: query, mode: "insensitive" as const } },
      ] } : {}),
    },
    orderBy: [{ minAge: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      code: true,
      minAge: true,
      maxAge: true,
      isActive: true,
      _count: { select: { assignments: true, competitions: true } },
    },
  });
}

export async function getAgeCategoryById(id: string) {
  await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return null;

  return prisma.age_categories.findUnique({
    where: { id },
    select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true },
  });
}
