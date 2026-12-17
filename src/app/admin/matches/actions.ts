"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import {
  CompetitionPlayerStatus,
  MatchEventType,
  MatchStatus,
  MatchSystem,
  RegistrationStatus,
  UserRole,
} from "@/generated/prisma/enums";
import { requireAdmin } from "@/lib/admin-auth";
import {
  calculateMatchScore,
  isApprovedMatchStatus,
  isMatchLineupEditableForAdmin,
  isMatchScheduleEditable,
  isPendingMatchMigrationError,
  isSubmittedMatchStatus,
  PENDING_MATCH_MIGRATION_MESSAGE,
  supportsAssistEventType,
  validateMatchEventRelationRules,
} from "@/lib/match-rules";
import { prisma } from "@/lib/prisma";
import { generateAutoMatchCode, detectScheduleConflicts, generateDoubleRoundRobinFixtures } from "@/lib/schedule-generator";
import { calculateStandings } from "@/lib/standings-rules";
import { z } from "zod";

const idSchema = z.string().uuid();
const scheduleSchema = z.object({
  competitionId: z.string().uuid(),
  homeCompetitionClubId: z.string().uuid(),
  awayCompetitionClubId: z.string().uuid(),
  kickoffAt: z.string().min(1, "Tanggal dan jam kickoff wajib diisi."),
  venue: z.string().trim().max(200).nullable(),
  round: z.coerce.number().int().min(1).max(1000).nullable(),
  leg: z.coerce.number().int().min(1).max(2),
  refereeId: z.string().uuid().nullable(),
  refereeName: z.string().trim().max(120).nullable().optional(),
  code: z.string().trim().max(50).nullable(),
}).superRefine((value, context) => {
  if (value.homeCompetitionClubId === value.awayCompetitionClubId) {
    context.addIssue({
      code: "custom",
      path: ["awayCompetitionClubId"],
      message: "Klub kandang dan tandang harus berbeda.",
    });
  }
  const date = new Date(value.kickoffAt);
  if (Number.isNaN(date.getTime())) {
    context.addIssue({
      code: "custom",
      path: ["kickoffAt"],
      message: "Format waktu kickoff tidak valid.",
    });
  }
});

const bulkScheduleRowSchema = z.object({
  homeCompetitionClubId: z.string().uuid(),
  awayCompetitionClubId: z.string().uuid(),
  round: z.coerce.number().int().min(1).max(1000),
  leg: z.coerce.number().int().min(1).max(2),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal wajib format YYYY-MM-DD."),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Jam wajib format HH:MM."),
  venue: z.string().trim().max(200).nullable(),
  refereeId: z.string().uuid().nullable(),
  refereeName: z.string().trim().max(120).nullable(),
});

const bulkScheduleSchema = z.object({
  competitionId: z.string().uuid("Pilih kompetisi yang valid."),
  rows: z.array(bulkScheduleRowSchema).min(1, "Isi tanggal dan jam minimal untuk satu pertandingan."),
});

function parseKickoffFromForm(formData: FormData) {
  const direct = String(formData.get("kickoffAt") ?? "").trim();
  if (direct) return direct;
  const date = String(formData.get("date") ?? "").trim();
  const time = String(formData.get("time") ?? "").trim();
  if (date && time) return `${date}T${time}:00+07:00`;
  return "";
}

const generateScheduleSchema = z.object({
  competitionId: z.string().uuid("Pilih kompetisi yang valid."),
  startKickoffAt: z.string().min(1, "Tanggal & jam kickoff pertama wajib diisi."),
  intervalDays: z.coerce.number().int().min(1, "Jarak antar putaran minimal 1 hari.").max(60, "Jarak antar putaran maksimal 60 hari."),
  venue: z.string().trim().max(200).nullable(),
}).superRefine((value, context) => {
  if (Number.isNaN(new Date(value.startKickoffAt).getTime())) {
    context.addIssue({
      code: "custom",
      path: ["startKickoffAt"],
      message: "Format tanggal kickoff pertama tidak valid.",
    });
  }
});

const adminEventSchema = z.object({
  eventType: z.nativeEnum(MatchEventType),
  clubId: z.string().uuid("Klub kejadian tidak valid."),
  playerMatchId: z.string().uuid("Pilih pemain utama."),
  relatedPlayerMatchId: z.string().uuid().nullable(),
  assistMatchPlayerId: z.string().uuid().nullable(),
  minute: z.coerce.number().int().min(0).max(300),
  addedTime: z.coerce.number().int().min(0).max(30),
  notes: z.string().trim().max(1000).nullable(),
});

function revalidateMatchPages(matchId?: string, competitionId?: string) {
  revalidatePath("/admin/matches");
  revalidatePath("/admin/live");
  revalidatePath("/admin/standings");
  revalidatePath("/admin/stats");
  revalidatePath("/referee");
  revalidatePath("/coach");
  revalidatePath("/coach/matches");
  revalidatePath("/player");
  revalidatePath("/player/matches");
  revalidatePath("/matches");
  revalidatePath("/");
  if (matchId) {
    revalidatePath(`/matches/${matchId}`);
    revalidatePath(`/admin/matches/${matchId}`);
    revalidatePath(`/referee/matches/${matchId}`);
    revalidatePath(`/coach/matches/${matchId}`);
  }
  if (competitionId) {
    revalidatePath(`/admin/competitions/${competitionId}`);
    revalidatePath(`/standings/${competitionId}`);
    revalidatePath(`/stats/${competitionId}`);
  }
}

async function recomputeCompetitionStandings(
  tx: Prisma.TransactionClient,
  competitionId: string,
) {
  const competition = await tx.competitions.findUnique({
    where: { id: competitionId },
    select: {
      winPoints: true,
      drawPoints: true,
      lossPoints: true,
      clubs: {
        where: { status: RegistrationStatus.APPROVED },
        select: { id: true, club: { select: { id: true, name: true, logoUrl: true } } },
      },
      adjustments: {
        select: { competitionClubId: true, pointsDelta: true },
      },
      matches: {
        where: {
          OR: [{ status: MatchStatus.FINISHED }, { status: MatchStatus.APPROVED }],
          approvedAt: { not: null },
          homeScore: { not: null },
          awayScore: { not: null },
        },
        select: { homeCompetitionClubId: true, awayCompetitionClubId: true, homeScore: true, awayScore: true },
      },
    },
  });
  if (!competition) return;

  const rows = calculateStandings({
    clubs: competition.clubs.map((entry) => ({
      id: entry.id,
      clubId: entry.club.id,
      clubName: entry.club.name,
      logoUrl: entry.club.logoUrl,
    })),
    matches: competition.matches,
    adjustments: competition.adjustments,
    winPoints: competition.winPoints,
    drawPoints: competition.drawPoints,
    lossPoints: competition.lossPoints,
  });

  for (const row of rows) {
    const data = {
      played: row.played,
      won: row.won,
      drawn: row.drawn,
      lost: row.lost,
      goalsFor: row.goalsFor,
      goalsAgainst: row.goalsAgainst,
      points: row.points,
    };
    await tx.standings.upsert({
      where: { competitionId_competitionClubId: { competitionId, competitionClubId: row.id } },
      create: { competitionId, competitionClubId: row.id, ...data },
      update: data,
    });
  }
}

export async function createMatchAction(
  _state: { status: "idle" | "error" | "success"; message: string },
  formData: FormData,
): Promise<{ status: "idle" | "error" | "success"; message: string }> {
  const admin = await requireAdmin();
  const raw = {
    competitionId: formData.get("competitionId"),
    homeCompetitionClubId: formData.get("homeCompetitionClubId"),
    awayCompetitionClubId: formData.get("awayCompetitionClubId"),
    kickoffAt: parseKickoffFromForm(formData),
    venue: formData.get("venue") || null,
    round: formData.get("round") || null,
    leg: formData.get("leg") || "1",
    refereeId: formData.get("refereeId") || null,
    refereeName: formData.get("refereeName") ? String(formData.get("refereeName")) : null,
    code: formData.get("code") || null,
  };
  const parsed = scheduleSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error" as const, message: parsed.error.issues[0]?.message ?? "Periksa data jadwal." };
  }

  try {
    const match = await prisma.$transaction(async (tx) => {
      const competition = await tx.competitions.findUnique({
        where: { id: parsed.data.competitionId },
        select: {
          id: true,
          name: true,
          status: true,
          seasonId: true,
          ageCategoryId: true,
          season: { select: { year: true } },
          ageCategory: { select: { code: true, name: true } },
          _count: { select: { matches: true } },
        },
      });
      if (!competition) throw new Error("COMPETITION_NOT_FOUND");
      const entries = await tx.competition_clubs.findMany({
        where: {
          id: { in: [parsed.data.homeCompetitionClubId, parsed.data.awayCompetitionClubId] },
          competitionId: parsed.data.competitionId,
          status: RegistrationStatus.APPROVED,
        },
        select: { id: true, clubId: true },
      });
      if (entries.length !== 2) throw new Error("CLUB_NOT_APPROVED");
      if (parsed.data.refereeId) {
        const referee = await tx.users.findFirst({
          where: { id: parsed.data.refereeId, role: UserRole.REFEREE, isActive: true },
          select: { id: true },
        });
        if (!referee) throw new Error("REFEREE_INVALID");
      }

      const kickoffAt = new Date(parsed.data.kickoffAt);
      const nearbyMatches = await tx.matches.findMany({
        where: {
          status: { not: MatchStatus.CANCELLED },
          kickoffAt: {
            gte: new Date(kickoffAt.getTime() - 120 * 60 * 1000),
            lte: new Date(kickoffAt.getTime() + 120 * 60 * 1000),
          },
        },
        select: {
          id: true,
          homeCompetitionClubId: true,
          awayCompetitionClubId: true,
          kickoffAt: true,
          refereeId: true,
          refereeName: true,
        },
      });
      const conflicts = detectScheduleConflicts(
        {
          homeCompetitionClubId: parsed.data.homeCompetitionClubId,
          awayCompetitionClubId: parsed.data.awayCompetitionClubId,
          kickoffAt,
          refereeId: parsed.data.refereeId,
          refereeName: parsed.data.refereeName ?? null,
        },
        nearbyMatches,
      );
      if (conflicts.length > 0) {
        throw new Error(`SCHEDULE_CONFLICT:${conflicts[0].message}`);
      }

      const resolvedCode =
        parsed.data.code ||
        generateAutoMatchCode({
          categoryCodeOrName: competition.ageCategory.code || competition.ageCategory.name,
          seasonYear: competition.season.year,
          leg: parsed.data.leg,
          round: parsed.data.round,
          sequence: competition._count.matches + 1,
        });

      const created = await tx.matches.create({
        data: {
          code: resolvedCode,
          competitionId: competition.id,
          homeCompetitionClubId: parsed.data.homeCompetitionClubId,
          awayCompetitionClubId: parsed.data.awayCompetitionClubId,
          kickoffAt,
          venue: parsed.data.venue,
          round: parsed.data.round,
          leg: parsed.data.leg,
          refereeId: parsed.data.refereeId,
          refereeName: parsed.data.refereeName || null,
          status: MatchStatus.UPCOMING,
        },
        select: { id: true, code: true, competitionId: true, status: true, kickoffAt: true, venue: true, refereeName: true },
      });
      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "CREATE",
          entityType: "match",
          entityId: created.id,
          beforeData: Prisma.DbNull,
          afterData: {
            ...created,
            competitionName: competition.name,
            seasonId: competition.seasonId,
            ageCategoryId: competition.ageCategoryId,
          },
        },
      });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    revalidateMatchPages(match.id, match.competitionId);
    return { status: "success" as const, message: `Jadwal pertandingan (${match.code}) berhasil dibuat.` };
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.startsWith("SCHEDULE_CONFLICT:")) {
        return { status: "error" as const, message: error.message.slice("SCHEDULE_CONFLICT:".length) };
      }
      const messages: Record<string, string> = {
        COMPETITION_NOT_FOUND: "Kompetisi tidak ditemukan.",
        CLUB_NOT_APPROVED: "Kedua klub harus terdaftar dan disetujui pada kompetisi.",
        REFEREE_INVALID: "Wasit tidak aktif atau tidak memiliki role REFEREE.",
      };
      if (messages[error.message]) return { status: "error" as const, message: messages[error.message] };
    }
    if (isPendingMatchMigrationError(error)) {
      return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { status: "error" as const, message: "Kode pertandingan sudah digunakan atau pasangan klub pada putaran ini ganda." };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { status: "error" as const, message: "Jadwal berubah bersamaan. Muat ulang lalu coba lagi." };
    }
    throw error;
  }
}

export async function bulkScheduleMatchesAction(input: z.input<typeof bulkScheduleSchema>) {
  const admin = await requireAdmin();
  const parsed = bulkScheduleSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error" as const, message: parsed.error.issues[0]?.message ?? "Periksa isian jadwal massal." };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const competition = await tx.competitions.findUnique({
        where: { id: parsed.data.competitionId },
        select: {
          id: true,
          name: true,
          season: { select: { year: true } },
          ageCategory: { select: { code: true, name: true } },
          clubs: {
            where: { status: RegistrationStatus.APPROVED },
            select: { id: true },
          },
          matches: {
            where: { status: { not: MatchStatus.CANCELLED } },
            select: {
              id: true,
              homeCompetitionClubId: true,
              awayCompetitionClubId: true,
              leg: true,
              round: true,
              kickoffAt: true,
              refereeId: true,
              refereeName: true,
            },
          },
        },
      });
      if (!competition) throw new Error("COMPETITION_NOT_FOUND");
      const approvedIds = new Set(competition.clubs.map((c) => c.id));
      const existingPairKeys = new Set(
        competition.matches.map((m) => `${m.homeCompetitionClubId}->${m.awayCompetitionClubId}`),
      );

      const activeRefereeIds = new Set(
        (await tx.users.findMany({
          where: { role: UserRole.REFEREE, isActive: true },
          select: { id: true },
        })).map((u) => u.id),
      );

      const scheduledSlots = competition.matches.map((m) => ({
        id: m.id,
        homeCompetitionClubId: m.homeCompetitionClubId,
        awayCompetitionClubId: m.awayCompetitionClubId,
        kickoffAt: m.kickoffAt,
        refereeId: m.refereeId,
        refereeName: m.refereeName,
      }));

      let seq = competition.matches.length + 1;
      const createdIds: string[] = [];

      for (const row of parsed.data.rows) {
        if (row.homeCompetitionClubId === row.awayCompetitionClubId) {
          throw new Error("SAME_CLUB_PAIR");
        }
        if (!approvedIds.has(row.homeCompetitionClubId) || !approvedIds.has(row.awayCompetitionClubId)) {
          throw new Error("CLUB_NOT_APPROVED");
        }
        if (row.refereeId && !activeRefereeIds.has(row.refereeId)) {
          throw new Error("REFEREE_INVALID");
        }
        const pairKey = `${row.homeCompetitionClubId}->${row.awayCompetitionClubId}`;
        if (existingPairKeys.has(pairKey)) {
          throw new Error("PAIR_ALREADY_SCHEDULED");
        }

        const kickoffAt = new Date(`${row.date}T${row.time}:00+07:00`);
        if (Number.isNaN(kickoffAt.getTime())) throw new Error("INVALID_DATE");

        const conflicts = detectScheduleConflicts(
          {
            homeCompetitionClubId: row.homeCompetitionClubId,
            awayCompetitionClubId: row.awayCompetitionClubId,
            kickoffAt,
            refereeId: row.refereeId,
            refereeName: row.refereeName,
          },
          scheduledSlots,
        );
        if (conflicts.length > 0) {
          throw new Error(`SCHEDULE_CONFLICT:${conflicts[0].message}`);
        }

        const code = generateAutoMatchCode({
          categoryCodeOrName: competition.ageCategory.code || competition.ageCategory.name,
          seasonYear: competition.season.year,
          leg: row.leg,
          round: row.round,
          sequence: seq++,
        });

        const created = await tx.matches.create({
          data: {
            code,
            competitionId: competition.id,
            homeCompetitionClubId: row.homeCompetitionClubId,
            awayCompetitionClubId: row.awayCompetitionClubId,
            kickoffAt,
            venue: row.venue,
            round: row.round,
            leg: row.leg,
            refereeId: row.refereeId,
            refereeName: row.refereeName,
            status: MatchStatus.UPCOMING,
          },
          select: { id: true },
        });
        createdIds.push(created.id);
        existingPairKeys.add(pairKey);
        scheduledSlots.push({
          id: created.id,
          homeCompetitionClubId: row.homeCompetitionClubId,
          awayCompetitionClubId: row.awayCompetitionClubId,
          kickoffAt,
          refereeId: row.refereeId,
          refereeName: row.refereeName,
        });
      }

      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "BULK_SCHEDULE_MATCHES",
          entityType: "competition",
          entityId: competition.id,
          beforeData: { existingMatches: competition.matches.length },
          afterData: { createdCount: createdIds.length, matchIds: createdIds },
        },
      });

      return { competitionId: competition.id, createdCount: createdIds.length };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15000 });

    revalidateMatchPages(undefined, result.competitionId);
    return {
      status: "success" as const,
      message: `${result.createdCount} jadwal pertandingan berhasil disimpan tanpa konflik.`,
    };
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.startsWith("SCHEDULE_CONFLICT:")) {
        return { status: "error" as const, message: error.message.slice("SCHEDULE_CONFLICT:".length) };
      }
      const messages: Record<string, string> = {
        COMPETITION_NOT_FOUND: "Kompetisi tidak ditemukan.",
        SAME_CLUB_PAIR: "Klub kandang dan tandang tidak boleh sama.",
        CLUB_NOT_APPROVED: "Semua klub harus berstatus Disetujui pada kompetisi.",
        REFEREE_INVALID: "Akun Wasit tidak aktif atau tidak memiliki role REFEREE.",
        PAIR_ALREADY_SCHEDULED: "Salah satu pasangan kandang-tandang sudah pernah dijadwalkan. Muat ulang halaman.",
        INVALID_DATE: "Format tanggal atau jam pada salah satu baris tidak valid.",
      };
      if (messages[error.message]) return { status: "error" as const, message: messages[error.message] };
    }
    if (isPendingMatchMigrationError(error)) {
      return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { status: "error" as const, message: "Terjadi duplikasi kode pertandingan atau pasangan klub." };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { status: "error" as const, message: "Jadwal berubah bersamaan. Muat ulang lalu coba lagi." };
    }
    throw error;
  }
}

export async function generateDoubleRoundRobinAction(
  _state: { status: "idle" | "error" | "success"; message: string },
  formData: FormData,
): Promise<{ status: "idle" | "error" | "success"; message: string }> {
  const admin = await requireAdmin();
  const parsed = generateScheduleSchema.safeParse({
    competitionId: formData.get("competitionId"),
    startKickoffAt: formData.get("startKickoffAt"),
    intervalDays: formData.get("intervalDays") || "7",
    venue: formData.get("venue") || null,
  });
  if (!parsed.success) {
    return { status: "error" as const, message: parsed.error.issues[0]?.message ?? "Periksa parameter generator jadwal." };
  }

  try {
    const summary = await prisma.$transaction(async (tx) => {
      const competition = await tx.competitions.findUnique({
        where: { id: parsed.data.competitionId },
        select: {
          id: true,
          name: true,
          matchSystem: true,
          season: { select: { year: true } },
          ageCategory: { select: { code: true, name: true } },
          clubs: {
            where: { status: RegistrationStatus.APPROVED },
            orderBy: { club: { name: "asc" } },
            select: { id: true, club: { select: { name: true } } },
          },
          _count: { select: { matches: true } },
        },
      });
      if (!competition) throw new Error("COMPETITION_NOT_FOUND");
      if (competition.matchSystem !== MatchSystem.DOUBLE_ROUND_ROBIN) {
        throw new Error("UNSUPPORTED_MATCH_SYSTEM");
      }
      if (competition._count.matches > 0) {
        throw new Error("MATCHES_ALREADY_EXIST");
      }
      if (competition.clubs.length < 2) {
        throw new Error("INSUFFICIENT_APPROVED_CLUBS");
      }

      const fixtures = generateDoubleRoundRobinFixtures(competition.clubs.map((c) => c.id));
      const baseDate = new Date(parsed.data.startKickoffAt);
      const roundsPerLeg = Math.max(...fixtures.filter((f) => f.leg === 1).map((f) => f.round));
      const prefix = (competition.ageCategory.code || competition.ageCategory.name)
        .replace(/[^A-Za-z0-9]/g, "")
        .toUpperCase()
        .slice(0, 8);
      const yearSuffix = String(competition.season.year).slice(-2);

      const createdIds: string[] = [];
      for (const fixture of fixtures) {
        const roundOffset = (fixture.leg === 1 ? fixture.round - 1 : roundsPerLeg + fixture.round - 1);
        const kickoffAt = new Date(baseDate.getTime() + roundOffset * parsed.data.intervalDays * 24 * 60 * 60 * 1000);
        const code = `${prefix}${yearSuffix}-L${fixture.leg}R${fixture.round}-${String(fixture.matchNumberInRound).padStart(2, "0")}`;
        const created = await tx.matches.create({
          data: {
            code,
            competitionId: competition.id,
            homeCompetitionClubId: fixture.homeCompetitionClubId,
            awayCompetitionClubId: fixture.awayCompetitionClubId,
            kickoffAt,
            venue: parsed.data.venue,
            round: fixture.round,
            leg: fixture.leg,
            status: MatchStatus.UPCOMING,
          },
          select: { id: true },
        });
        createdIds.push(created.id);
      }

      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "GENERATE_DOUBLE_ROUND_ROBIN",
          entityType: "competition",
          entityId: competition.id,
          beforeData: { existingMatches: 0 },
          afterData: {
            competitionName: competition.name,
            approvedClubs: competition.clubs.length,
            createdMatches: createdIds.length,
            intervalDays: parsed.data.intervalDays,
            startKickoffAt: baseDate.toISOString(),
          },
        },
      });

      return { competitionId: competition.id, count: createdIds.length, clubCount: competition.clubs.length };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15000 });

    revalidateMatchPages(undefined, summary.competitionId);
    return {
      status: "success" as const,
      message: `Berhasil membuat ${summary.count} jadwal home-away (double round robin) untuk ${summary.clubCount} klub disetujui.`,
    };
  } catch (error) {
    if (error instanceof Error) {
      const messages: Record<string, string> = {
        COMPETITION_NOT_FOUND: "Kompetisi tidak ditemukan.",
        UNSUPPORTED_MATCH_SYSTEM: "Sistem pertandingan kompetisi bukan double round robin.",
        MATCHES_ALREADY_EXIST: "Kompetisi sudah memiliki jadwal pertandingan. Hapus/tinjau jadwal yang ada atau tambahkan manual agar riwayat tidak ganda.",
        INSUFFICIENT_APPROVED_CLUBS: "Minimal 2 klub berstatus Disetujui diperlukan untuk membuat jadwal double round robin.",
      };
      if (messages[error.message]) return { status: "error" as const, message: messages[error.message] };
    }
    if (isPendingMatchMigrationError(error)) {
      return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { status: "error" as const, message: "Terjadi bentrok kode pertandingan atau jadwal ganda. Periksa jadwal yang ada." };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { status: "error" as const, message: "Data kompetisi berubah bersamaan. Muat ulang lalu coba lagi." };
    }
    throw error;
  }
}

export async function updateMatchScheduleAction(
  matchId: string,
  _state: { status: "idle" | "error" | "success"; message: string | null },
  formData: FormData,
): Promise<{ status: "idle" | "error" | "success"; message: string | null }> {
  const admin = await requireAdmin();
  if (!idSchema.safeParse(matchId).success) return { status: "error" as const, message: "ID pertandingan tidak valid." };
  const raw = {
    competitionId: formData.get("competitionId"),
    homeCompetitionClubId: formData.get("homeCompetitionClubId"),
    awayCompetitionClubId: formData.get("awayCompetitionClubId"),
    kickoffAt: parseKickoffFromForm(formData),
    venue: formData.get("venue") || null,
    round: formData.get("round") || null,
    leg: formData.get("leg") || "1",
    refereeId: formData.get("refereeId") || null,
    refereeName: formData.get("refereeName") ? String(formData.get("refereeName")) : null,
    code: formData.get("code") || null,
  };
  const parsed = scheduleSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error" as const, message: parsed.error.issues[0]?.message ?? "Periksa data jadwal." };
  }
  try {
    await prisma.$transaction(async (tx) => {
      const before = await tx.matches.findUnique({
        where: { id: matchId },
        select: {
          id: true,
          code: true,
          competitionId: true,
          homeCompetitionClubId: true,
          awayCompetitionClubId: true,
          kickoffAt: true,
          venue: true,
          round: true,
          leg: true,
          refereeId: true,
          status: true,
          resultSubmittedAt: true,
        },
      });
      if (!before) throw new Error("MATCH_NOT_FOUND");
      if (!isMatchScheduleEditable(before.status, before.resultSubmittedAt)) {
        throw new Error("MATCH_HISTORY_LOCKED");
      }
      if (parsed.data.competitionId !== before.competitionId) {
        throw new Error("COMPETITION_LOCKED");
      }
      const entries = await tx.competition_clubs.findMany({
        where: {
          id: { in: [parsed.data.homeCompetitionClubId, parsed.data.awayCompetitionClubId] },
          competitionId: before.competitionId,
          status: RegistrationStatus.APPROVED,
        },
        select: { id: true },
      });
      if (entries.length !== 2) throw new Error("CLUB_NOT_APPROVED");
      if (parsed.data.refereeId) {
        const referee = await tx.users.findFirst({
          where: { id: parsed.data.refereeId, role: UserRole.REFEREE, isActive: true },
          select: { id: true },
        });
        if (!referee) throw new Error("REFEREE_INVALID");
      }
      const kickoffAt = new Date(parsed.data.kickoffAt);
      const nearbyMatches = await tx.matches.findMany({
        where: {
          id: { not: matchId },
          status: { not: MatchStatus.CANCELLED },
          kickoffAt: {
            gte: new Date(kickoffAt.getTime() - 120 * 60 * 1000),
            lte: new Date(kickoffAt.getTime() + 120 * 60 * 1000),
          },
        },
        select: {
          id: true,
          homeCompetitionClubId: true,
          awayCompetitionClubId: true,
          kickoffAt: true,
          refereeId: true,
          refereeName: true,
        },
      });
      const conflicts = detectScheduleConflicts(
        {
          id: matchId,
          homeCompetitionClubId: parsed.data.homeCompetitionClubId,
          awayCompetitionClubId: parsed.data.awayCompetitionClubId,
          kickoffAt,
          refereeId: parsed.data.refereeId,
          refereeName: parsed.data.refereeName ?? null,
        },
        nearbyMatches,
      );
      if (conflicts.length > 0) {
        throw new Error(`SCHEDULE_CONFLICT:${conflicts[0].message}`);
      }
      const after = await tx.matches.update({
        where: { id: matchId },
        data: {
          code: parsed.data.code,
          homeCompetitionClubId: parsed.data.homeCompetitionClubId,
          awayCompetitionClubId: parsed.data.awayCompetitionClubId,
          kickoffAt,
          venue: parsed.data.venue,
          round: parsed.data.round,
          leg: parsed.data.leg,
          refereeId: parsed.data.refereeId,
          refereeName: parsed.data.refereeName || null,
        },
        select: {
          id: true,
          code: true,
          competitionId: true,
          homeCompetitionClubId: true,
          awayCompetitionClubId: true,
          status: true,
          kickoffAt: true,
          venue: true,
          round: true,
          leg: true,
          refereeId: true,
          refereeName: true,
        },
      });
      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "UPDATE_SCHEDULE",
          entityType: "match",
          entityId: matchId,
          beforeData: before,
          afterData: after,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.startsWith("SCHEDULE_CONFLICT:")) {
        return { status: "error" as const, message: error.message.slice("SCHEDULE_CONFLICT:".length) };
      }
      const messages: Record<string, string> = {
        MATCH_NOT_FOUND: "Pertandingan tidak ditemukan.",
        MATCH_HISTORY_LOCKED: "Jadwal tidak dapat diubah setelah pertandingan LIVE, hasil dikirim, atau selesai.",
        COMPETITION_LOCKED: "Kompetisi pertandingan tidak dapat diganti.",
        CLUB_NOT_APPROVED: "Kedua klub harus terdaftar dan disetujui pada kompetisi.",
        REFEREE_INVALID: "Wasit tidak aktif atau tidak memiliki role REFEREE.",
      };
      if (messages[error.message]) return { status: "error" as const, message: messages[error.message] };
    }
    if (isPendingMatchMigrationError(error)) {
      return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { status: "error" as const, message: "Kode pertandingan sudah digunakan atau pasangan klub pada putaran ini ganda." };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { status: "error" as const, message: "Jadwal berubah bersamaan. Muat ulang lalu coba lagi." };
    }
    throw error;
  }
  revalidateMatchPages(matchId, parsed.data.competitionId);
  return { status: "success" as const, message: "Jadwal pertandingan berhasil diperbarui dan dicatat di riwayat." };
}

const adminDirectStatuses: MatchStatus[] = [
  MatchStatus.UPCOMING,
  MatchStatus.LIVE,
  MatchStatus.HALFTIME,
  MatchStatus.POSTPONED,
  MatchStatus.CANCELLED,
];

export async function setMatchStatusAction(matchId: string, status: MatchStatus) {
  const admin = await requireAdmin();
  if (!idSchema.safeParse(matchId).success) return { status: "error" as const, message: "ID pertandingan tidak valid." };
  if (!adminDirectStatuses.includes(status)) {
    return {
      status: "error" as const,
      message: "Status selesai/verifikasi harus melalui alur submit Wasit, persetujuan Admin, atau koreksi hasil.",
    };
  }
  let competitionId: string | undefined;
  try {
    await prisma.$transaction(async (tx) => {
      const before = await tx.matches.findUnique({
        where: { id: matchId },
        select: {
          id: true,
          competitionId: true,
          status: true,
          homeScore: true,
          awayScore: true,
          resultSubmittedAt: true,
          approvedAt: true,
        },
      });
      if (!before) throw new Error("MATCH_NOT_FOUND");
      competitionId = before.competitionId;
      if (before.resultSubmittedAt || isSubmittedMatchStatus(before.status) || isApprovedMatchStatus(before.status)) {
        throw new Error("SUBMITTED_MATCH_LOCKED");
      }
      const initializeScore = status === MatchStatus.LIVE && (before.homeScore === null || before.awayScore === null);
      await tx.matches.update({
        where: { id: matchId },
        data: {
          status,
          ...(initializeScore ? { homeScore: before.homeScore ?? 0, awayScore: before.awayScore ?? 0 } : {}),
        },
      });
      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "UPDATE_STATUS",
          entityType: "match",
          entityId: matchId,
          beforeData: { status: before.status, homeScore: before.homeScore, awayScore: before.awayScore },
          afterData: { status, ...(initializeScore ? { homeScore: before.homeScore ?? 0, awayScore: before.awayScore ?? 0 } : {}) },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "MATCH_NOT_FOUND") return { status: "error" as const, message: "Pertandingan tidak ditemukan." };
      if (error.message === "SUBMITTED_MATCH_LOCKED") {
        return { status: "error" as const, message: "Pertandingan yang sudah dikirim atau disetujui hanya dapat diproses melalui persetujuan atau koreksi hasil Admin." };
      }
    }
    if (isPendingMatchMigrationError(error)) {
      return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { status: "error" as const, message: "Status berubah bersamaan. Muat ulang lalu coba lagi." };
    }
    throw error;
  }
  revalidateMatchPages(matchId, competitionId);
  return { status: "success" as const, message: "Status pertandingan diperbarui." };
}

export async function approveMatchResultAction(matchId: string) {
  const admin = await requireAdmin();
  if (!idSchema.safeParse(matchId).success) return { status: "error" as const, message: "ID pertandingan tidak valid." };
  let competitionId: string | undefined;
  try {
    await prisma.$transaction(async (tx) => {
      const match = await tx.matches.findUnique({
        where: { id: matchId },
        select: { id: true, competitionId: true, status: true, resultSubmittedAt: true, homeScore: true, awayScore: true },
      });
      if (!match) throw new Error("MATCH_NOT_FOUND");
      competitionId = match.competitionId;
      if (!match.resultSubmittedAt || !isSubmittedMatchStatus(match.status)) {
        throw new Error("NOT_PENDING_REVIEW");
      }
      const before = { status: match.status, homeScore: match.homeScore, awayScore: match.awayScore };
      const now = new Date();
      await tx.matches.update({
        where: { id: matchId },
        data: { status: MatchStatus.FINISHED, approvedBy: admin.id, approvedAt: now },
      });
      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "APPROVE_RESULT",
          entityType: "match",
          entityId: matchId,
          beforeData: before,
          afterData: {
            status: MatchStatus.FINISHED,
            approvedBy: admin.id,
            approvedAt: now.toISOString(),
            homeScore: match.homeScore,
            awayScore: match.awayScore,
          },
        },
      });
      await recomputeCompetitionStandings(tx, match.competitionId);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "MATCH_NOT_FOUND") return { status: "error" as const, message: "Pertandingan tidak ditemukan." };
      if (error.message === "NOT_PENDING_REVIEW") {
        return { status: "error" as const, message: "Hanya hasil yang sudah dikirim Wasit dan menunggu verifikasi yang dapat disetujui." };
      }
    }
    if (isPendingMatchMigrationError(error)) {
      return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { status: "error" as const, message: "Data berubah bersamaan. Muat ulang lalu coba lagi." };
    }
    throw error;
  }
  revalidateMatchPages(matchId, competitionId);
  return { status: "success" as const, message: "Hasil pertandingan disetujui dan klasemen resmi diperbarui." };
}

export async function correctMatchResultAction(matchId: string, homeScore: number, awayScore: number, reason: string) {
  const admin = await requireAdmin();
  if (!idSchema.safeParse(matchId).success) return { status: "error" as const, message: "ID pertandingan tidak valid." };
  if (!Number.isInteger(homeScore) || !Number.isInteger(awayScore) || homeScore < 0 || awayScore < 0) {
    return { status: "error" as const, message: "Skor koreksi harus berupa angka tidak negatif." };
  }
  const trimmedReason = reason.trim();
  if (trimmedReason.length < 3) return { status: "error" as const, message: "Alasan koreksi wajib diisi (minimal 3 karakter)." };
  let competitionId: string | undefined;
  try {
    await prisma.$transaction(async (tx) => {
      const match = await tx.matches.findUnique({
        where: { id: matchId },
        select: {
          id: true,
          competitionId: true,
          status: true,
          resultSubmittedAt: true,
          homeScore: true,
          awayScore: true,
          correctionReason: true,
          resultSubmissions: { select: { id: true } },
        },
      });
      if (!match) throw new Error("MATCH_NOT_FOUND");
      competitionId = match.competitionId;
      if (!match.resultSubmittedAt || !match.resultSubmissions.length) throw new Error("NO_SUBMISSION");
      const before = {
        status: match.status,
        homeScore: match.homeScore,
        awayScore: match.awayScore,
        correctionReason: match.correctionReason,
      };
      const now = new Date();
      await tx.matches.update({
        where: { id: matchId },
        data: {
          homeScore,
          awayScore,
          status: MatchStatus.FINISHED,
          approvedBy: admin.id,
          approvedAt: now,
          correctionReason: trimmedReason,
          correctedAt: now,
          correctedBy: admin.id,
        },
      });
      await tx.match_result_submissions.update({
        where: { matchId },
        data: {
          correctionReason: trimmedReason,
          correctedAt: now,
          correctedBy: admin.id,
          correctedHomeScore: homeScore,
          correctedAwayScore: awayScore,
        },
      });
      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "CORRECT_MATCH_RESULT",
          entityType: "match",
          entityId: matchId,
          beforeData: before,
          afterData: {
            status: MatchStatus.FINISHED,
            homeScore,
            awayScore,
            correctionReason: trimmedReason,
            correctedBy: admin.id,
          },
        },
      });
      await recomputeCompetitionStandings(tx, match.competitionId);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "MATCH_NOT_FOUND") return { status: "error" as const, message: "Pertandingan tidak ditemukan." };
      if (error.message === "NO_SUBMISSION") return { status: "error" as const, message: "Koreksi hanya dapat dilakukan setelah Wasit mengirim hasil." };
    }
    if (isPendingMatchMigrationError(error)) {
      return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { status: "error" as const, message: "Data berubah bersamaan. Muat ulang lalu coba lagi." };
    }
    throw error;
  }
  revalidateMatchPages(matchId, competitionId);
  return { status: "success" as const, message: "Koreksi skor disimpan dan klasemen resmi diperbarui." };
}

async function syncScoreAfterAdminEventCorrection(
  tx: Prisma.TransactionClient,
  match: {
    id: string;
    competitionId: string;
    status: MatchStatus;
    resultSubmittedAt: Date | null;
    homeEntry: { clubId: string };
    awayEntry: { clubId: string };
    resultSubmissions: { id: string }[];
  },
  adminId: string,
  reason: string,
) {
  const activeEvents = await tx.match_events.findMany({
    where: { matchId: match.id, deletedAt: null },
    select: { eventType: true, clubId: true },
  });
  const score = calculateMatchScore(activeEvents, match.homeEntry.clubId, match.awayEntry.clubId);
  const now = new Date();
  await tx.matches.update({
    where: { id: match.id },
    data: {
      homeScore: score.homeScore,
      awayScore: score.awayScore,
      correctionReason: reason,
      correctedAt: now,
      correctedBy: adminId,
    },
  });
  if (match.resultSubmittedAt && match.resultSubmissions.length > 0) {
    await tx.match_result_submissions.update({
      where: { matchId: match.id },
      data: {
        correctionReason: reason,
        correctedAt: now,
        correctedBy: adminId,
        correctedHomeScore: score.homeScore,
        correctedAwayScore: score.awayScore,
      },
    });
  }
  if (isApprovedMatchStatus(match.status)) {
    await recomputeCompetitionStandings(tx, match.competitionId);
  }
  return score;
}

export async function adminAddMatchEventAction(
  matchId: string,
  input: z.input<typeof adminEventSchema>,
  reason: string,
) {
  const admin = await requireAdmin();
  if (!idSchema.safeParse(matchId).success) return { status: "error" as const, message: "ID pertandingan tidak valid." };
  const parsed = adminEventSchema.safeParse(input);
  if (!parsed.success) return { status: "error" as const, message: parsed.error.issues[0]?.message ?? "Periksa data kejadian." };
  const relationError = validateMatchEventRelationRules({
    eventType: parsed.data.eventType,
    playerMatchId: parsed.data.playerMatchId,
    relatedPlayerMatchId: parsed.data.relatedPlayerMatchId,
    assistMatchPlayerId: parsed.data.assistMatchPlayerId,
  });
  if (relationError) return { status: "error" as const, message: relationError };
  const trimmedReason = reason.trim();
  if (trimmedReason.length < 3) return { status: "error" as const, message: "Alasan koreksi Admin wajib diisi (minimal 3 karakter)." };

  let competitionId: string | undefined;
  try {
    await prisma.$transaction(async (tx) => {
      const match = await tx.matches.findUnique({
        where: { id: matchId },
        select: {
          id: true,
          competitionId: true,
          status: true,
          homeScore: true,
          awayScore: true,
          resultSubmittedAt: true,
          homeEntry: { select: { clubId: true } },
          awayEntry: { select: { clubId: true } },
          resultSubmissions: { select: { id: true } },
        },
      });
      if (!match) throw new Error("MATCH_NOT_FOUND");
      competitionId = match.competitionId;
      if (parsed.data.clubId !== match.homeEntry.clubId && parsed.data.clubId !== match.awayEntry.clubId) {
        throw new Error("CLUB_NOT_IN_MATCH");
      }
      const playerMatch = await tx.match_players.findFirst({
        where: { id: parsed.data.playerMatchId, matchId, competitionId: match.competitionId },
        select: { competitionPlayer: { select: { clubId: true } } },
      });
      if (!playerMatch || playerMatch.competitionPlayer.clubId !== parsed.data.clubId) {
        throw new Error("PLAYER_CLUB_MISMATCH");
      }
      if (parsed.data.eventType === MatchEventType.SUBSTITUTION && parsed.data.relatedPlayerMatchId) {
        const related = await tx.match_players.findFirst({
          where: { id: parsed.data.relatedPlayerMatchId, matchId, competitionId: match.competitionId },
          select: { competitionPlayer: { select: { clubId: true } } },
        });
        if (!related || related.competitionPlayer.clubId !== parsed.data.clubId) {
          throw new Error("SUBSTITUTION_CLUB_MISMATCH");
        }
      }
      const assistId = supportsAssistEventType(parsed.data.eventType) ? parsed.data.assistMatchPlayerId : null;
      if (assistId) {
        const assist = await tx.match_players.findFirst({
          where: { id: assistId, matchId, competitionId: match.competitionId },
          select: { competitionPlayer: { select: { clubId: true } } },
        });
        if (!assist || assist.competitionPlayer.clubId !== parsed.data.clubId) {
          throw new Error("ASSIST_CLUB_MISMATCH");
        }
      }
      const created = await tx.match_events.create({
        data: {
          matchId,
          competitionId: match.competitionId,
          clubId: parsed.data.clubId,
          playerMatchId: parsed.data.playerMatchId,
          relatedPlayerMatchId: parsed.data.eventType === MatchEventType.SUBSTITUTION ? parsed.data.relatedPlayerMatchId : null,
          assistMatchPlayerId: assistId,
          eventType: parsed.data.eventType,
          minute: parsed.data.minute,
          addedTime: parsed.data.addedTime,
          notes: parsed.data.notes,
          recordedBy: admin.id,
          updatedBy: admin.id,
        },
        select: { id: true, eventType: true, minute: true, addedTime: true, clubId: true },
      });
      const score = await syncScoreAfterAdminEventCorrection(tx, match, admin.id, trimmedReason);
      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "ADMIN_ADD_MATCH_EVENT",
          entityType: "match",
          entityId: matchId,
          beforeData: { homeScore: match.homeScore, awayScore: match.awayScore },
          afterData: {
            eventId: created.id,
            ...created,
            homeScore: score.homeScore,
            awayScore: score.awayScore,
            correctionReason: trimmedReason,
          },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error) {
      const messages: Record<string, string> = {
        MATCH_NOT_FOUND: "Pertandingan tidak ditemukan.",
        CLUB_NOT_IN_MATCH: "Klub bukan peserta pertandingan ini.",
        PLAYER_CLUB_MISMATCH: "Pemain utama tidak berasal dari susunan pemain klub tersebut.",
        SUBSTITUTION_CLUB_MISMATCH: "Pemain pergantian harus berasal dari klub yang sama.",
        ASSIST_CLUB_MISMATCH: "Pemberi assist harus berasal dari klub pencetak gol.",
      };
      if (messages[error.message]) return { status: "error" as const, message: messages[error.message] };
    }
    if (isPendingMatchMigrationError(error)) {
      return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { status: "error" as const, message: "Data berubah bersamaan. Muat ulang lalu coba lagi." };
    }
    throw error;
  }
  revalidateMatchPages(matchId, competitionId);
  return { status: "success" as const, message: "Koreksi kejadian ditambahkan; skor & klasemen disinkronkan." };
}

export async function adminDeleteMatchEventAction(matchId: string, eventId: string, reason: string) {
  const admin = await requireAdmin();
  if (!idSchema.safeParse(matchId).success || !idSchema.safeParse(eventId).success) {
    return { status: "error" as const, message: "ID pertandingan atau kejadian tidak valid." };
  }
  const trimmedReason = reason.trim();
  if (trimmedReason.length < 3) return { status: "error" as const, message: "Alasan penghapusan kejadian wajib diisi (minimal 3 karakter)." };

  let competitionId: string | undefined;
  try {
    await prisma.$transaction(async (tx) => {
      const match = await tx.matches.findUnique({
        where: { id: matchId },
        select: {
          id: true,
          competitionId: true,
          status: true,
          homeScore: true,
          awayScore: true,
          resultSubmittedAt: true,
          homeEntry: { select: { clubId: true } },
          awayEntry: { select: { clubId: true } },
          resultSubmissions: { select: { id: true } },
        },
      });
      if (!match) throw new Error("MATCH_NOT_FOUND");
      competitionId = match.competitionId;
      const before = await tx.match_events.findFirst({
        where: { id: eventId, matchId, deletedAt: null },
        select: { id: true, eventType: true, minute: true, addedTime: true, clubId: true, playerMatchId: true },
      });
      if (!before) throw new Error("EVENT_NOT_FOUND");

      await tx.match_events.update({
        where: { id: eventId },
        data: { deletedAt: new Date(), updatedBy: admin.id },
      });
      const score = await syncScoreAfterAdminEventCorrection(tx, match, admin.id, trimmedReason);
      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "ADMIN_DELETE_MATCH_EVENT",
          entityType: "match",
          entityId: matchId,
          beforeData: { event: before, homeScore: match.homeScore, awayScore: match.awayScore },
          afterData: {
            deletedEventId: eventId,
            homeScore: score.homeScore,
            awayScore: score.awayScore,
            correctionReason: trimmedReason,
          },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "MATCH_NOT_FOUND") return { status: "error" as const, message: "Pertandingan tidak ditemukan." };
      if (error.message === "EVENT_NOT_FOUND") return { status: "error" as const, message: "Kejadian tidak ditemukan." };
    }
    if (isPendingMatchMigrationError(error)) {
      return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { status: "error" as const, message: "Data berubah bersamaan. Muat ulang lalu coba lagi." };
    }
    throw error;
  }
  revalidateMatchPages(matchId, competitionId);
  return { status: "success" as const, message: "Kejadian dihapus oleh Admin; skor & klasemen disinkronkan." };
}

export async function setMatchLineupAction(
  matchId: string,
  competitionPlayerId: string,
  competitionClubId: string,
  isStarter: boolean,
  appeared: boolean,
  options?: { isCaptain?: boolean; jerseyNumberSnapshot?: number | null; positionSnapshot?: string | null },
) {
  const admin = await requireAdmin();
  if (
    !idSchema.safeParse(matchId).success ||
    !idSchema.safeParse(competitionPlayerId).success ||
    !idSchema.safeParse(competitionClubId).success
  ) {
    return { status: "error" as const, message: "Data susunan pemain tidak valid." };
  }
  let competitionId: string | undefined;
  try {
    await prisma.$transaction(async (tx) => {
      const match = await tx.matches.findUnique({
        where: { id: matchId },
        select: {
          id: true,
          competitionId: true,
          status: true,
          resultSubmittedAt: true,
          homeEntry: { select: { id: true, clubId: true } },
          awayEntry: { select: { id: true, clubId: true } },
        },
      });
      if (!match) throw new Error("MATCH_NOT_FOUND");
      competitionId = match.competitionId;
      if (!isMatchLineupEditableForAdmin(match.status, match.resultSubmittedAt)) {
        throw new Error("MATCH_LOCKED");
      }
      if (competitionClubId !== match.homeEntry.id && competitionClubId !== match.awayEntry.id) {
        throw new Error("CLUB_NOT_IN_MATCH");
      }
      const registration = await tx.competition_players.findFirst({
        where: {
          id: competitionPlayerId,
          competitionId: match.competitionId,
          competitionClubId,
          status: { in: [CompetitionPlayerStatus.APPROVED, CompetitionPlayerStatus.ACTIVE] },
        },
        select: {
          id: true,
          competitionClubId: true,
          clubId: true,
          jerseyNumber: true,
          playerProfile: { select: { position: true, jerseyNumber: true } },
        },
      });
      if (!registration) throw new Error("PLAYER_NOT_APPROVED");
      const before = await tx.match_players.findUnique({
        where: { matchId_competitionPlayerId: { matchId, competitionPlayerId } },
      });
      const resolvedCaptain = options?.isCaptain ?? before?.isCaptain ?? false;
      const resolvedJersey =
        options?.jerseyNumberSnapshot !== undefined
          ? options.jerseyNumberSnapshot
          : (before?.jerseyNumberSnapshot ?? registration.jerseyNumber ?? registration.playerProfile.jerseyNumber);
      const resolvedPosition =
        options?.positionSnapshot !== undefined
          ? (options.positionSnapshot?.trim() || null)
          : (before?.positionSnapshot ?? registration.playerProfile.position);

      if (resolvedCaptain) {
        await tx.match_players.updateMany({
          where: { matchId, competitionClubId, isCaptain: true, NOT: { competitionPlayerId } },
          data: { isCaptain: false },
        });
      }

      const after = await tx.match_players.upsert({
        where: { matchId_competitionPlayerId: { matchId, competitionPlayerId } },
        create: {
          matchId,
          competitionId: match.competitionId,
          competitionClubId: registration.competitionClubId,
          competitionPlayerId,
          isStarter,
          isCaptain: resolvedCaptain,
          appeared,
          jerseyNumberSnapshot: resolvedJersey,
          positionSnapshot: resolvedPosition,
        },
        update: {
          isStarter,
          isCaptain: resolvedCaptain,
          appeared,
          jerseyNumberSnapshot: resolvedJersey,
          positionSnapshot: resolvedPosition,
        },
      });
      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "UPDATE_MATCH_LINEUP",
          entityType: "match_player",
          entityId: after.id,
          beforeData: before ? { id: before.id, isStarter: before.isStarter, appeared: before.appeared } : Prisma.DbNull,
          afterData: { id: after.id, isStarter: after.isStarter, appeared: after.appeared, competitionPlayerId: after.competitionPlayerId },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error) {
      const messages: Record<string, string> = {
        MATCH_NOT_FOUND: "Pertandingan tidak ditemukan.",
        MATCH_LOCKED: "Susunan pemain dikunci setelah hasil dikirim atau pertandingan selesai.",
        CLUB_NOT_IN_MATCH: "Klub tidak menjadi peserta pertandingan ini.",
        PLAYER_NOT_APPROVED: "Pemain belum disetujui pada kompetisi atau tidak berasal dari klub pertandingan.",
      };
      if (messages[error.message]) return { status: "error" as const, message: messages[error.message] };
    }
    if (isPendingMatchMigrationError(error)) {
      return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
    }
    throw error;
  }
  revalidateMatchPages(matchId, competitionId);
  return { status: "success" as const, message: "Susunan pemain berhasil diperbarui." };
}

export async function populateMatchLineupFromRosterAction(matchId: string, competitionClubId: string) {
  const admin = await requireAdmin();
  if (!idSchema.safeParse(matchId).success || !idSchema.safeParse(competitionClubId).success) {
    return { status: "error" as const, message: "Data pertandingan atau klub tidak valid." };
  }
  let competitionId: string | undefined;
  let addedCount = 0;
  try {
    await prisma.$transaction(async (tx) => {
      const match = await tx.matches.findUnique({
        where: { id: matchId },
        select: {
          id: true,
          competitionId: true,
          status: true,
          resultSubmittedAt: true,
          homeCompetitionClubId: true,
          awayCompetitionClubId: true,
        },
      });
      if (!match) throw new Error("MATCH_NOT_FOUND");
      competitionId = match.competitionId;
      if (!isMatchLineupEditableForAdmin(match.status, match.resultSubmittedAt)) {
        throw new Error("MATCH_LOCKED");
      }
      if (competitionClubId !== match.homeCompetitionClubId && competitionClubId !== match.awayCompetitionClubId) {
        throw new Error("CLUB_NOT_IN_MATCH");
      }
      const eligible = await tx.competition_players.findMany({
        where: {
          competitionId: match.competitionId,
          competitionClubId,
          status: { in: [CompetitionPlayerStatus.APPROVED, CompetitionPlayerStatus.ACTIVE] },
        },
        select: { id: true, playerProfile: { select: { position: true } } },
      });
      if (eligible.length === 0) throw new Error("NO_APPROVED_PLAYERS");

      const existing = await tx.match_players.findMany({
        where: { matchId, competitionClubId },
        select: { competitionPlayerId: true },
      });
      const existingIds = new Set(existing.map((e) => e.competitionPlayerId));
      const toCreate = eligible.filter((p) => !existingIds.has(p.id));
      if (toCreate.length > 0) {
        await tx.match_players.createMany({
          data: toCreate.map((p) => ({
            matchId,
            competitionId: match.competitionId,
            competitionClubId,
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
            actorId: admin.id,
            action: "POPULATE_MATCH_LINEUP",
            entityType: "match",
            entityId: matchId,
            beforeData: { existingCount: existing.length, competitionClubId },
            afterData: { addedCount, totalCount: existing.length + addedCount, competitionClubId },
          },
        });
      }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error) {
      const messages: Record<string, string> = {
        MATCH_NOT_FOUND: "Pertandingan tidak ditemukan.",
        MATCH_LOCKED: "Susunan pemain dikunci setelah hasil dikirim atau pertandingan selesai.",
        CLUB_NOT_IN_MATCH: "Klub tidak menjadi peserta pertandingan ini.",
        NO_APPROVED_PLAYERS: "Belum ada pemain yang disetujui pada kompetisi untuk klub ini.",
      };
      if (messages[error.message]) return { status: "error" as const, message: messages[error.message] };
    }
    if (isPendingMatchMigrationError(error)) {
      return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
    }
    throw error;
  }
  revalidateMatchPages(matchId, competitionId);
  return {
    status: "success" as const,
    message: addedCount > 0 ? `${addedCount} pemain resmi ditambahkan ke susunan pemain.` : "Semua pemain resmi klub sudah ada di susunan pemain.",
  };
}

export async function removeMatchLineupPlayerAction(matchId: string, matchPlayerId: string) {
  const admin = await requireAdmin();
  if (!idSchema.safeParse(matchId).success || !idSchema.safeParse(matchPlayerId).success) {
    return { status: "error" as const, message: "ID tidak valid." };
  }
  let competitionId: string | undefined;
  try {
    await prisma.$transaction(async (tx) => {
      const match = await tx.matches.findUnique({
        where: { id: matchId },
        select: { id: true, competitionId: true, status: true, resultSubmittedAt: true },
      });
      if (!match) throw new Error("MATCH_NOT_FOUND");
      competitionId = match.competitionId;
      if (!isMatchLineupEditableForAdmin(match.status, match.resultSubmittedAt)) {
        throw new Error("MATCH_LOCKED");
      }
      const row = await tx.match_players.findFirst({
        where: { id: matchPlayerId, matchId },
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
          actorId: admin.id,
          action: "REMOVE_MATCH_LINEUP",
          entityType: "match_player",
          entityId: matchPlayerId,
          beforeData: row,
          afterData: { removed: true },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error) {
      const messages: Record<string, string> = {
        MATCH_NOT_FOUND: "Pertandingan tidak ditemukan.",
        MATCH_LOCKED: "Susunan pemain dikunci setelah hasil dikirim atau pertandingan selesai.",
        LINEUP_NOT_FOUND: "Pemain tidak ada di susunan pemain.",
        PLAYER_HAS_EVENTS: "Pemain sudah tercatat pada kejadian pertandingan sehingga tidak dapat dihapus dari daftar.",
      };
      if (messages[error.message]) return { status: "error" as const, message: messages[error.message] };
    }
    if (isPendingMatchMigrationError(error)) {
      return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
    }
    throw error;
  }
  revalidateMatchPages(matchId, competitionId);
  return { status: "success" as const, message: "Pemain dikeluarkan dari susunan pemain." };
}
