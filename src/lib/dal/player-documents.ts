import "server-only";

import { z } from "zod";
import { PlayerDocumentType, UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canCoachManagePlayer } from "@/lib/coach-age-categories";

const idSchema = z.string().uuid();
const typeSchema = z.nativeEnum(PlayerDocumentType);

async function findAccessiblePlayer(playerId: string, roles: UserRole[]) {
  const actor = await requireRole(...(roles as [UserRole, ...UserRole[]]));
  if (!idSchema.safeParse(playerId).success) return null;

  const player = await prisma.player_profiles.findFirst({
    where: {
      id: playerId,
      ...(actor.role === UserRole.COACH
        ? { isActive: true, club: { isActive: true, assignments: { some: { endedAt: null, coach: { userId: actor.id } } } } }
        : {}),
      ...(actor.role === UserRole.PLAYER ? { userId: actor.id, isActive: true } : {}),
    },
    select: { id: true, isActive: true, clubId: true, birthDate: true },
  });
  if (player && actor.role === UserRole.COACH && !(await canCoachManagePlayer(prisma, actor.id, player))) return null;
  return player ? { actor, player } : null;
}

export async function canReadPlayerDocuments(playerId: string) {
  return findAccessiblePlayer(playerId, [UserRole.ADMIN, UserRole.COACH, UserRole.PLAYER]);
}

export async function canUploadPlayerDocuments(playerId: string) {
  return findAccessiblePlayer(playerId, [UserRole.ADMIN, UserRole.COACH, UserRole.PLAYER]);
}

export async function canDeletePlayerDocuments(playerId: string) {
  return findAccessiblePlayer(playerId, [UserRole.ADMIN]);
}

export async function canReviewPlayerDocuments(playerId: string) {
  return findAccessiblePlayer(playerId, [UserRole.ADMIN, UserRole.COACH]);
}

export async function getPlayerDocumentForAccess(playerId: string, type: string) {
  const access = await canReadPlayerDocuments(playerId);
  if (!access || !typeSchema.safeParse(type).success) return null;

  return prisma.player_documents.findFirst({
    where: { playerId, type: type as PlayerDocumentType, deletedAt: null },
    select: { id: true, playerId: true, type: true, storageKey: true, contentType: true, sizeBytes: true },
  });
}
