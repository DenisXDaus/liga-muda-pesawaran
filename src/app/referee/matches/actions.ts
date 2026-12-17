"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { MatchEventType, MatchStatus, UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import {
  calculateMatchScore,
  canRefereeChangeLiveStatus,
  isLiveMatchStatus,
  isPendingMatchMigrationError,
  PENDING_MATCH_MIGRATION_MESSAGE,
  supportsAssistEventType,
  validateMatchEventRelationRules,
} from "@/lib/match-rules";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const idSchema = z.string().uuid();
const eventSchema = z.object({
  eventType: z.nativeEnum(MatchEventType),
  clubId: z.string().uuid("Klub kejadian tidak valid."),
  playerMatchId: z.string().uuid("Pilih pemain utama."),
  relatedPlayerMatchId: z.string().uuid().nullable(),
  assistMatchPlayerId: z.string().uuid().nullable(),
  minute: z.coerce.number().int().min(0).max(300),
  addedTime: z.coerce.number().int().min(0).max(30),
  notes: z.string().trim().max(1000).nullable(),
});

function revalidate(matchId: string, competitionId?: string) {
  revalidatePath(`/referee/matches/${matchId}`);
  revalidatePath(`/admin/matches/${matchId}`);
  revalidatePath(`/coach/matches/${matchId}`);
  revalidatePath(`/matches/${matchId}`);
  revalidatePath("/referee");
  revalidatePath("/admin/matches");
  revalidatePath("/coach/matches");
  revalidatePath("/player/matches");
  revalidatePath("/matches");
  revalidatePath("/");
  if (competitionId) {
    revalidatePath(`/standings/${competitionId}`);
    revalidatePath(`/stats/${competitionId}`);
  }
}

async function requireEditableMatch(tx: Prisma.TransactionClient, matchId: string, refereeUserId: string) {
  const match = await tx.matches.findUnique({
    where: { id: matchId },
    select: {
      id: true,
      competitionId: true,
      refereeId: true,
      refereeName: true,
      status: true,
      resultSubmittedAt: true,
      homeEntry: { select: { id: true, clubId: true } },
      awayEntry: { select: { id: true, clubId: true } },
    },
  });
  if (!match) throw new Error("MATCH_NOT_FOUND");
  if (match.refereeId !== refereeUserId) throw new Error("MATCH_NOT_ASSIGNED");
  if (!isLiveMatchStatus(match.status) || match.resultSubmittedAt) throw new Error("MATCH_LOCKED");
  return match;
}

async function validateEventPlayersInTx(
  tx: Prisma.TransactionClient,
  match: { id: string; competitionId: string; homeEntry: { clubId: string }; awayEntry: { clubId: string } },
  data: z.infer<typeof eventSchema>,
) {
  if (data.clubId !== match.homeEntry.clubId && data.clubId !== match.awayEntry.clubId) {
    throw new Error("CLUB_NOT_IN_MATCH");
  }
  const playerMatch = await tx.match_players.findFirst({
    where: {
      id: data.playerMatchId,
      matchId: match.id,
      competitionId: match.competitionId,
    },
    select: {
      id: true,
      competitionPlayer: { select: { clubId: true } },
    },
  });
  if (!playerMatch) throw new Error("PLAYER_NOT_IN_ROSTER");
  if (playerMatch.competitionPlayer.clubId !== data.clubId) throw new Error("PLAYER_CLUB_MISMATCH");

  if (data.eventType === MatchEventType.SUBSTITUTION) {
    if (!data.relatedPlayerMatchId) throw new Error("SUBSTITUTION_PARTNER_REQUIRED");
    const related = await tx.match_players.findFirst({
      where: { id: data.relatedPlayerMatchId, matchId: match.id, competitionId: match.competitionId },
      select: { competitionPlayer: { select: { clubId: true } } },
    });
    if (!related || related.competitionPlayer.clubId !== data.clubId) throw new Error("SUBSTITUTION_CLUB_MISMATCH");
  }

  const assistId = supportsAssistEventType(data.eventType) ? data.assistMatchPlayerId : null;
  if (assistId) {
    const assist = await tx.match_players.findFirst({
      where: { id: assistId, matchId: match.id, competitionId: match.competitionId },
      select: { competitionPlayer: { select: { clubId: true } } },
    });
    if (!assist || assist.competitionPlayer.clubId !== data.clubId) throw new Error("ASSIST_CLUB_MISMATCH");
  }

  return {
    relatedPlayerMatchId: data.eventType === MatchEventType.SUBSTITUTION ? data.relatedPlayerMatchId : null,
    assistMatchPlayerId: assistId,
  };
}

async function recomputeMatchScore(tx: Prisma.TransactionClient, matchId: string) {
  const match = await tx.matches.findUnique({
    where: { id: matchId },
    select: {
      id: true,
      homeEntry: { select: { clubId: true } },
      awayEntry: { select: { clubId: true } },
      events: { where: { deletedAt: null }, select: { eventType: true, clubId: true } },
    },
  });
  if (!match) throw new Error("MATCH_NOT_FOUND");
  const score = calculateMatchScore(match.events, match.homeEntry.clubId, match.awayEntry.clubId);
  await tx.matches.update({
    where: { id: matchId },
    data: { homeScore: score.homeScore, awayScore: score.awayScore },
  });
  return score;
}

const refereeErrorMessages: Record<string, string> = {
  MATCH_NOT_FOUND: "Pertandingan tidak ditemukan.",
  MATCH_NOT_ASSIGNED: "Pertandingan tidak ditugaskan kepada Wasit ini.",
  MATCH_LOCKED: "Pertandingan belum LIVE atau hasil sudah dikunci untuk Wasit.",
  STATUS_TRANSITION_DENIED: "Perubahan status pertandingan ini tidak diizinkan untuk Wasit.",
  EVENT_NOT_FOUND: "Kejadian tidak ditemukan.",
  PLAYER_NOT_IN_ROSTER: "Pemain utama tidak berasal dari susunan pemain pertandingan.",
  PLAYER_CLUB_MISMATCH: "Pemain tidak berasal dari klub pada kejadian.",
  CLUB_NOT_IN_MATCH: "Klub tidak merupakan peserta pertandingan.",
  SUBSTITUTION_PARTNER_REQUIRED: "Pergantian pemain wajib mencatat pemain keluar dan masuk.",
  SUBSTITUTION_CLUB_MISMATCH: "Pemain pergantian harus berasal dari klub yang sama.",
  ASSIST_CLUB_MISMATCH: "Pemberi assist harus berasal dari klub yang mencetak gol.",
  RESULT_ALREADY_SUBMITTED: "Hasil pertandingan sudah dikirim dan tidak dapat dikirim ulang.",
  MATCH_NOT_LIVE: "Hasil hanya dapat dikirim dari status pertandingan LIVE atau istirahat.",
};

function mapRefereeError(error: unknown) {
  if (error instanceof Error && refereeErrorMessages[error.message]) {
    return { status: "error" as const, message: refereeErrorMessages[error.message] };
  }
  if (isPendingMatchMigrationError(error)) {
    return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return { status: "error" as const, message: "Hasil sudah dikirim bersamaan oleh permintaan lain." };
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
    return { status: "error" as const, message: "Data pertandingan berubah bersamaan. Muat ulang lalu coba lagi." };
  }
  return null;
}

export async function setRefereeMatchStatusAction(matchId: string, nextStatus: MatchStatus) {
  const referee = await requireRole(UserRole.REFEREE);
  if (!idSchema.safeParse(matchId).success) {
    return { status: "error" as const, message: "ID pertandingan tidak valid." };
  }
  if (nextStatus !== MatchStatus.LIVE && nextStatus !== MatchStatus.HALFTIME) {
    return { status: "error" as const, message: "Wasit hanya dapat mengatur status LIVE atau Istirahat." };
  }

  let competitionId: string | undefined;
  try {
    await prisma.$transaction(async (tx) => {
      const match = await tx.matches.findUnique({
        where: { id: matchId },
        select: {
          id: true,
          competitionId: true,
          refereeId: true,
          refereeName: true,
          status: true,
          homeScore: true,
          awayScore: true,
          resultSubmittedAt: true,
        },
      });
      if (!match) throw new Error("MATCH_NOT_FOUND");
      if (match.refereeId !== referee.id) throw new Error("MATCH_NOT_ASSIGNED");
      if (!canRefereeChangeLiveStatus(match.status, nextStatus, match.resultSubmittedAt)) {
        throw new Error("STATUS_TRANSITION_DENIED");
      }
      competitionId = match.competitionId;
      const initializeScore = nextStatus === MatchStatus.LIVE && (match.homeScore === null || match.awayScore === null);
      await tx.matches.update({
        where: { id: matchId },
        data: {
          status: nextStatus,
          ...(initializeScore ? { homeScore: match.homeScore ?? 0, awayScore: match.awayScore ?? 0 } : {}),
        },
      });
      await tx.audit_logs.create({
        data: {
          actorId: referee.id,
          action: "REFEREE_UPDATE_STATUS",
          entityType: "match",
          entityId: matchId,
          beforeData: { status: match.status, homeScore: match.homeScore, awayScore: match.awayScore },
          afterData: {
            status: nextStatus,
            refereeName: match.refereeName,
            ...(initializeScore ? { homeScore: match.homeScore ?? 0, awayScore: match.awayScore ?? 0 } : {}),
          },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    const mapped = mapRefereeError(error);
    if (mapped) return mapped;
    throw error;
  }

  revalidate(matchId, competitionId);
  return {
    status: "success" as const,
    message: nextStatus === MatchStatus.LIVE ? "Pertandingan kini berstatus LIVE." : "Pertandingan berstatus Istirahat (Halftime).",
  };
}

export async function addMatchEventAction(matchId: string, input: z.input<typeof eventSchema>) {
  const referee = await requireRole(UserRole.REFEREE);
  if (!idSchema.safeParse(matchId).success) return { status: "error" as const, message: "ID pertandingan tidak valid." };
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) return { status: "error" as const, message: parsed.error.issues[0]?.message ?? "Periksa data kejadian." };
  const relationError = validateMatchEventRelationRules({
    eventType: parsed.data.eventType,
    playerMatchId: parsed.data.playerMatchId,
    relatedPlayerMatchId: parsed.data.relatedPlayerMatchId,
    assistMatchPlayerId: parsed.data.assistMatchPlayerId,
  });
  if (relationError) return { status: "error" as const, message: relationError };

  let competitionId: string | undefined;
  try {
    await prisma.$transaction(async (tx) => {
      const match = await requireEditableMatch(tx, matchId, referee.id);
      competitionId = match.competitionId;
      const validatedRefs = await validateEventPlayersInTx(tx, match, parsed.data);

      const created = await tx.match_events.create({
        data: {
          matchId,
          competitionId: match.competitionId,
          clubId: parsed.data.clubId,
          playerMatchId: parsed.data.playerMatchId,
          relatedPlayerMatchId: validatedRefs.relatedPlayerMatchId,
          assistMatchPlayerId: validatedRefs.assistMatchPlayerId,
          eventType: parsed.data.eventType,
          minute: parsed.data.minute,
          addedTime: parsed.data.addedTime,
          notes: parsed.data.notes,
          recordedBy: referee.id,
          updatedBy: referee.id,
        },
        select: { id: true },
      });
      const score = await recomputeMatchScore(tx, matchId);
      await tx.audit_logs.create({
        data: {
          actorId: referee.id,
          action: "CREATE_MATCH_EVENT",
          entityType: "match_event",
          entityId: created.id,
          beforeData: Prisma.DbNull,
          afterData: {
            matchId,
            refereeName: match.refereeName,
            eventType: parsed.data.eventType,
            clubId: parsed.data.clubId,
            minute: parsed.data.minute,
            addedTime: parsed.data.addedTime,
            ...score,
          },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    const mapped = mapRefereeError(error);
    if (mapped) return mapped;
    throw error;
  }
  revalidate(matchId, competitionId);
  return { status: "success" as const, message: "Kejadian pertandingan berhasil dicatat." };
}

export async function updateMatchEventAction(matchId: string, eventId: string, input: z.input<typeof eventSchema>) {
  const referee = await requireRole(UserRole.REFEREE);
  if (!idSchema.safeParse(matchId).success || !idSchema.safeParse(eventId).success) {
    return { status: "error" as const, message: "ID kejadian atau pertandingan tidak valid." };
  }
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) return { status: "error" as const, message: parsed.error.issues[0]?.message ?? "Periksa data kejadian." };
  const relationError = validateMatchEventRelationRules({
    eventType: parsed.data.eventType,
    playerMatchId: parsed.data.playerMatchId,
    relatedPlayerMatchId: parsed.data.relatedPlayerMatchId,
    assistMatchPlayerId: parsed.data.assistMatchPlayerId,
  });
  if (relationError) return { status: "error" as const, message: relationError };

  let competitionId: string | undefined;
  try {
    await prisma.$transaction(async (tx) => {
      const match = await requireEditableMatch(tx, matchId, referee.id);
      competitionId = match.competitionId;
      const before = await tx.match_events.findFirst({ where: { id: eventId, matchId, deletedAt: null } });
      if (!before) throw new Error("EVENT_NOT_FOUND");
      const validatedRefs = await validateEventPlayersInTx(tx, match, parsed.data);

      await tx.match_events.update({
        where: { id: eventId },
        data: {
          clubId: parsed.data.clubId,
          playerMatchId: parsed.data.playerMatchId,
          relatedPlayerMatchId: validatedRefs.relatedPlayerMatchId,
          assistMatchPlayerId: validatedRefs.assistMatchPlayerId,
          eventType: parsed.data.eventType,
          minute: parsed.data.minute,
          addedTime: parsed.data.addedTime,
          notes: parsed.data.notes,
          updatedBy: referee.id,
        },
      });
      const score = await recomputeMatchScore(tx, matchId);
      await tx.audit_logs.create({
        data: {
          actorId: referee.id,
          action: "UPDATE_MATCH_EVENT",
          entityType: "match_event",
          entityId: eventId,
          beforeData: before,
          afterData: { ...parsed.data, ...validatedRefs, refereeName: match.refereeName, ...score },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    const mapped = mapRefereeError(error);
    if (mapped) return mapped;
    throw error;
  }
  revalidate(matchId, competitionId);
  return { status: "success" as const, message: "Kejadian berhasil diperbarui dan skor disinkronkan." };
}

export async function deleteMatchEventAction(matchId: string, eventId: string) {
  const referee = await requireRole(UserRole.REFEREE);
  if (!idSchema.safeParse(matchId).success || !idSchema.safeParse(eventId).success) {
    return { status: "error" as const, message: "ID kejadian atau pertandingan tidak valid." };
  }
  let competitionId: string | undefined;
  try {
    await prisma.$transaction(async (tx) => {
      const match = await requireEditableMatch(tx, matchId, referee.id);
      competitionId = match.competitionId;
      const before = await tx.match_events.findFirst({ where: { id: eventId, matchId, deletedAt: null } });
      if (!before) throw new Error("EVENT_NOT_FOUND");
      await tx.match_events.update({ where: { id: eventId }, data: { deletedAt: new Date(), updatedBy: referee.id } });
      const score = await recomputeMatchScore(tx, matchId);
      await tx.audit_logs.create({
        data: {
          actorId: referee.id,
          action: "DELETE_MATCH_EVENT",
          entityType: "match_event",
          entityId: eventId,
          beforeData: before,
          afterData: { deleted: true, refereeName: match.refereeName, ...score },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    const mapped = mapRefereeError(error);
    if (mapped) return mapped;
    throw error;
  }
  revalidate(matchId, competitionId);
  return { status: "success" as const, message: "Kejadian dihapus dan skor diperbarui." };
}

export async function submitMatchResultAction(matchId: string) {
  const referee = await requireRole(UserRole.REFEREE);
  if (!idSchema.safeParse(matchId).success) return { status: "error" as const, message: "ID pertandingan tidak valid." };
  let competitionId: string | undefined;
  try {
    await prisma.$transaction(async (tx) => {
      const match = await tx.matches.findUnique({
        where: { id: matchId },
        select: {
          id: true,
          competitionId: true,
          refereeId: true,
          refereeName: true,
          status: true,
          resultSubmittedAt: true,
          homeScore: true,
          awayScore: true,
          homeEntry: { select: { clubId: true } },
          awayEntry: { select: { clubId: true } },
          events: { where: { deletedAt: null }, select: { eventType: true, clubId: true } },
          resultSubmissions: { select: { id: true } },
        },
      });
      if (!match) throw new Error("MATCH_NOT_FOUND");
      if (match.refereeId !== referee.id) throw new Error("MATCH_NOT_ASSIGNED");
      if (match.resultSubmittedAt || match.resultSubmissions.length) throw new Error("RESULT_ALREADY_SUBMITTED");
      if (!isLiveMatchStatus(match.status)) throw new Error("MATCH_NOT_LIVE");
      competitionId = match.competitionId;
      const score = calculateMatchScore(match.events, match.homeEntry.clubId, match.awayEntry.clubId);
      await tx.match_result_submissions.create({
        data: {
          matchId,
          submittedBy: referee.id,
          homeScore: score.homeScore,
          awayScore: score.awayScore,
        },
      });
      await tx.matches.update({
        where: { id: matchId },
        data: {
          homeScore: score.homeScore,
          awayScore: score.awayScore,
          status: MatchStatus.FINISHED_PENDING_REVIEW,
          resultSubmittedAt: new Date(),
          resultSubmittedBy: referee.id,
        },
      });
      await tx.audit_logs.create({
        data: {
          actorId: referee.id,
          action: "SUBMIT_MATCH_RESULT",
          entityType: "match",
          entityId: matchId,
          beforeData: { status: match.status, homeScore: match.homeScore, awayScore: match.awayScore },
          afterData: {
            status: MatchStatus.FINISHED_PENDING_REVIEW,
            homeScore: score.homeScore,
            awayScore: score.awayScore,
            submittedBy: referee.id,
            refereeName: match.refereeName,
          },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    const mapped = mapRefereeError(error);
    if (mapped) return mapped;
    throw error;
  }
  revalidate(matchId, competitionId);
  return { status: "success" as const, message: "Hasil akhir dikirim satu kali dan dikunci untuk Wasit." };
}
