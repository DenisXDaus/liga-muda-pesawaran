"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { CompetitionPlayerStatus, UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { getActiveCoachAgeScopes } from "@/lib/coach-age-categories";
import {
  isMatchLineupEditableForCoach,
  isPendingMatchMigrationError,
  PENDING_MATCH_MIGRATION_MESSAGE,
} from "@/lib/match-rules";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const idSchema = z.string().uuid();

function revalidateCoachMatch(matchId: string) {
  revalidatePath(`/coach/matches/${matchId}`);
  revalidatePath(`/admin/matches/${matchId}`);
  revalidatePath(`/referee/matches/${matchId}`);
  revalidatePath(`/matches/${matchId}`);
  revalidatePath("/coach/matches");
}

async function resolveCoachEditableMatchContext(
  tx: Prisma.TransactionClient,
  coachUserId: string,
  matchId: string,
) {
  const scopes = await getActiveCoachAgeScopes(tx, coachUserId);
  if (scopes.length !== 1 || scopes[0].ageCategories.length === 0) {
    throw new Error("COACH_SCOPE_INVALID");
  }
  const scope = scopes[0];
  const assignedCategoryIds = new Set(scope.ageCategories.flatMap((c) => (c.id ? [c.id] : [])));

  const match = await tx.matches.findUnique({
    where: { id: matchId },
    select: {
      id: true,
      competitionId: true,
      status: true,
      resultSubmittedAt: true,
      competition: { select: { ageCategoryId: true } },
      homeEntry: { select: { id: true, clubId: true } },
      awayEntry: { select: { id: true, clubId: true } },
    },
  });
  if (!match) throw new Error("MATCH_NOT_FOUND");
  if (!assignedCategoryIds.has(match.competition.ageCategoryId)) {
    throw new Error("CATEGORY_NOT_ASSIGNED");
  }
  const coachCompetitionClubId =
    match.homeEntry.clubId === scope.clubId
      ? match.homeEntry.id
      : match.awayEntry.clubId === scope.clubId
        ? match.awayEntry.id
        : null;
  if (!coachCompetitionClubId) throw new Error("CLUB_NOT_IN_MATCH");
  if (!isMatchLineupEditableForCoach(match.status, match.resultSubmittedAt)) {
    throw new Error("LINEUP_LOCKED");
  }
  return { match, clubId: scope.clubId, coachCompetitionClubId };
}

const coachLineupErrors: Record<string, string> = {
  COACH_SCOPE_INVALID: "Penugasan klub atau kategori usia Coach tidak aktif.",
  MATCH_NOT_FOUND: "Pertandingan tidak ditemukan.",
  CATEGORY_NOT_ASSIGNED: "Pertandingan berada di luar kategori usia penugasan Anda.",
  CLUB_NOT_IN_MATCH: "Klub penugasan Anda tidak bermain pada pertandingan ini.",
  LINEUP_LOCKED: "Susunan pemain oleh Coach hanya dapat diubah sebelum pertandingan dimulai (kickoff).",
  PLAYER_NOT_APPROVED: "Pemain belum disetujui pada kompetisi atau bukan dari klub Anda.",
  NO_APPROVED_PLAYERS: "Belum ada pemain yang disetujui pada kompetisi untuk klub Anda.",
  LINEUP_NOT_FOUND: "Pemain tidak ditemukan pada daftar susunan pemain klub Anda.",
  PLAYER_HAS_EVENTS: "Pemain sudah tercatat pada kejadian pertandingan sehingga tidak dapat dihapus.",
};

function mapCoachError(error: unknown) {
  if (error instanceof Error && coachLineupErrors[error.message]) {
    return { status: "error" as const, message: coachLineupErrors[error.message] };
  }
  if (isPendingMatchMigrationError(error)) {
    return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
    return { status: "error" as const, message: "Susunan pemain berubah bersamaan. Muat ulang lalu coba lagi." };
  }
  return null;
}

export async function setCoachMatchLineupAction(
  matchId: string,
  competitionPlayerId: string,
  isStarter: boolean,
) {
  const coach = await requireRole(UserRole.COACH);
  if (!idSchema.safeParse(matchId).success || !idSchema.safeParse(competitionPlayerId).success) {
    return { status: "error" as const, message: "Data susunan pemain tidak valid." };
  }
  try {
    await prisma.$transaction(async (tx) => {
      const { match, clubId, coachCompetitionClubId } = await resolveCoachEditableMatchContext(tx, coach.id, matchId);
      const registration = await tx.competition_players.findFirst({
        where: {
          id: competitionPlayerId,
          competitionId: match.competitionId,
          competitionClubId: coachCompetitionClubId,
          clubId,
          status: { in: [CompetitionPlayerStatus.APPROVED, CompetitionPlayerStatus.ACTIVE] },
        },
        select: { id: true, playerProfile: { select: { position: true } } },
      });
      if (!registration) throw new Error("PLAYER_NOT_APPROVED");
      const before = await tx.match_players.findUnique({
        where: { matchId_competitionPlayerId: { matchId, competitionPlayerId } },
      });
      const after = await tx.match_players.upsert({
        where: { matchId_competitionPlayerId: { matchId, competitionPlayerId } },
        create: {
          matchId,
          competitionId: match.competitionId,
          competitionClubId: coachCompetitionClubId,
          competitionPlayerId,
          isStarter,
          appeared: true,
          positionSnapshot: registration.playerProfile.position,
        },
        update: { isStarter },
      });
      await tx.audit_logs.create({
        data: {
          actorId: coach.id,
          action: "COACH_UPDATE_MATCH_LINEUP",
          entityType: "match_player",
          entityId: after.id,
          beforeData: before ? { isStarter: before.isStarter, appeared: before.appeared } : Prisma.DbNull,
          afterData: { matchId, competitionPlayerId, isStarter: after.isStarter, appeared: after.appeared },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    const mapped = mapCoachError(error);
    if (mapped) return mapped;
    throw error;
  }
  revalidateCoachMatch(matchId);
  return { status: "success" as const, message: "Susunan pemain klub berhasil diperbarui." };
}

export async function populateCoachMatchLineupAction(matchId: string) {
  const coach = await requireRole(UserRole.COACH);
  if (!idSchema.safeParse(matchId).success) {
    return { status: "error" as const, message: "ID pertandingan tidak valid." };
  }
  let addedCount = 0;
  try {
    await prisma.$transaction(async (tx) => {
      const { match, clubId, coachCompetitionClubId } = await resolveCoachEditableMatchContext(tx, coach.id, matchId);
      const eligible = await tx.competition_players.findMany({
        where: {
          competitionId: match.competitionId,
          competitionClubId: coachCompetitionClubId,
          clubId,
          status: { in: [CompetitionPlayerStatus.APPROVED, CompetitionPlayerStatus.ACTIVE] },
        },
        select: { id: true, playerProfile: { select: { position: true } } },
      });
      if (eligible.length === 0) throw new Error("NO_APPROVED_PLAYERS");
      const existing = await tx.match_players.findMany({
        where: { matchId, competitionClubId: coachCompetitionClubId },
        select: { competitionPlayerId: true },
      });
      const existingIds = new Set(existing.map((e) => e.competitionPlayerId));
      const toCreate = eligible.filter((p) => !existingIds.has(p.id));
      if (toCreate.length > 0) {
        await tx.match_players.createMany({
          data: toCreate.map((p) => ({
            matchId,
            competitionId: match.competitionId,
            competitionClubId: coachCompetitionClubId,
            competitionPlayerId: p.id,
            isStarter: false,
            appeared: true,
            positionSnapshot: p.playerProfile.position,
          })),
          skipDuplicates: true,
        });
        addedCount = toCreate.length;
        await tx.audit_logs.create({
          data: {
            actorId: coach.id,
            action: "COACH_POPULATE_MATCH_LINEUP",
            entityType: "match",
            entityId: matchId,
            beforeData: { existingCount: existing.length, competitionClubId: coachCompetitionClubId },
            afterData: { addedCount, totalCount: existing.length + addedCount, competitionClubId: coachCompetitionClubId },
          },
        });
      }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    const mapped = mapCoachError(error);
    if (mapped) return mapped;
    throw error;
  }
  revalidateCoachMatch(matchId);
  return {
    status: "success" as const,
    message: addedCount > 0 ? `${addedCount} pemain resmi klub ditambahkan ke susunan pemain.` : "Semua pemain resmi klub sudah ada di susunan pemain.",
  };
}

export async function removeCoachMatchLineupPlayerAction(matchId: string, matchPlayerId: string) {
  const coach = await requireRole(UserRole.COACH);
  if (!idSchema.safeParse(matchId).success || !idSchema.safeParse(matchPlayerId).success) {
    return { status: "error" as const, message: "ID tidak valid." };
  }
  try {
    await prisma.$transaction(async (tx) => {
      const { coachCompetitionClubId } = await resolveCoachEditableMatchContext(tx, coach.id, matchId);
      const row = await tx.match_players.findFirst({
        where: { id: matchPlayerId, matchId, competitionClubId: coachCompetitionClubId },
        select: { id: true, competitionPlayerId: true },
      });
      if (!row) throw new Error("LINEUP_NOT_FOUND");
      const eventRefs = await tx.match_events.count({
        where: {
          matchId,
          OR: [
            { playerMatchId: matchPlayerId },
            { relatedPlayerMatchId: matchPlayerId },
            { assistMatchPlayerId: matchPlayerId },
          ],
        },
      });
      if (eventRefs > 0) throw new Error("PLAYER_HAS_EVENTS");
      await tx.match_players.delete({ where: { id: matchPlayerId } });
      await tx.audit_logs.create({
        data: {
          actorId: coach.id,
          action: "COACH_REMOVE_MATCH_LINEUP",
          entityType: "match_player",
          entityId: matchPlayerId,
          beforeData: row,
          afterData: { removed: true },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    const mapped = mapCoachError(error);
    if (mapped) return mapped;
    throw error;
  }
  revalidateCoachMatch(matchId);
  return { status: "success" as const, message: "Pemain dikeluarkan dari susunan pemain klub." };
}
