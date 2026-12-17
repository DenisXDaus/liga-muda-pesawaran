"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { CompetitionPlayerStatus, RegistrationStatus, UserRole } from "@/generated/prisma/enums";
import { getActiveCoachAgeScopes } from "@/lib/coach-age-categories";
import { MIN_CLUB_ACTIVE_PLAYERS } from "@/lib/club-readiness";
import { isAssignableAgeCategory } from "@/lib/coach-age-category-rules";
import { getPlayerRegistrationMissingData } from "@/lib/competition-registration";
import { getPlayerAgeForCompetition, isCompetitionRegistrationOpen } from "@/lib/competition-rules";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const idSchema = z.string().uuid();
const registrationSchema = z.object({
  playerIds: z.array(z.string().uuid()).min(1, "Pilih minimal satu pemain."),
});

export type CompetitionRegistrationActionResult = {
  status: "success" | "error";
  message: string;
};

export async function submitCompetitionRegistrationAction(
  competitionId: string,
  playerIds: string[],
): Promise<CompetitionRegistrationActionResult> {
  const coach = await requireRole(UserRole.COACH);
  if (!idSchema.safeParse(competitionId).success) return { status: "error", message: "ID kompetisi tidak valid." };
  const parsed = registrationSchema.safeParse({ playerIds: [...new Set(playerIds)] });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Pilih pemain yang valid." };

  const now = new Date();
  try {
    await prisma.$transaction(async (tx) => {
      const scopes = await getActiveCoachAgeScopes(tx, coach.id);
      if (scopes.length !== 1 || scopes[0].ageCategories.length === 0) {
        throw new Error("COACH_ASSIGNMENT_INVALID");
      }
      const scope = scopes[0];
      const club = await tx.clubs.findFirst({
        where: { id: scope.clubId, isActive: true },
        select: { id: true, name: true },
      });
      if (!club) throw new Error("COACH_ASSIGNMENT_INVALID");

      const competition = await tx.competitions.findUnique({
        where: { id: competitionId },
        select: {
          id: true,
          name: true,
          seasonId: true,
          status: true,
          registrationStartAt: true,
          registrationEndAt: true,
          season: { select: { status: true } },
          ageCategory: { select: { id: true, code: true, name: true, minAge: true, maxAge: true, isActive: true } },
          clubs: { where: { clubId: club.id }, select: { id: true, status: true } },
        },
      });
      if (!competition) throw new Error("COMPETITION_NOT_FOUND");
      if (!scope.ageCategories.some((category) => category.id === competition.ageCategory.id)) {
        throw new Error("CATEGORY_NOT_ASSIGNED");
      }
      if (!isAssignableAgeCategory(competition.ageCategory)) throw new Error("CATEGORY_INVALID");
      if (!isCompetitionRegistrationOpen(
        competition.status,
        competition.season.status,
        competition.registrationStartAt,
        competition.registrationEndAt,
        now,
      )) throw new Error("REGISTRATION_CLOSED");

      let clubEntry = competition.clubs[0] ?? null;
      if (clubEntry &&
        clubEntry.status !== RegistrationStatus.PENDING &&
        clubEntry.status !== RegistrationStatus.APPROVED &&
        clubEntry.status !== RegistrationStatus.REJECTED &&
        clubEntry.status !== RegistrationStatus.WITHDRAWN) {
        throw new Error("CLUB_REGISTRATION_INVALID");
      }
      if (!clubEntry) {
        const activeClubPlayers = await tx.player_profiles.count({
          where: { clubId: club.id, isActive: true },
        });
        if (activeClubPlayers < MIN_CLUB_ACTIVE_PLAYERS) {
          throw new Error(`CLUB_MIN_PLAYERS:${activeClubPlayers}`);
        }
        clubEntry = await tx.competition_clubs.create({
          data: { competitionId: competition.id, clubId: club.id, status: RegistrationStatus.PENDING },
          select: { id: true, status: true },
        });
        await tx.audit_logs.create({
          data: {
            actorId: coach.id,
            action: "REGISTER_CLUB",
            entityType: "competition_club",
            entityId: clubEntry.id,
            beforeData: Prisma.DbNull,
            afterData: { competitionId: competition.id, clubId: club.id, clubName: club.name, status: RegistrationStatus.PENDING },
          },
        });
      } else if (clubEntry.status === RegistrationStatus.REJECTED || clubEntry.status === RegistrationStatus.WITHDRAWN) {
        const activeClubPlayers = await tx.player_profiles.count({
          where: { clubId: club.id, isActive: true },
        });
        if (activeClubPlayers < MIN_CLUB_ACTIVE_PLAYERS) {
          throw new Error(`CLUB_MIN_PLAYERS:${activeClubPlayers}`);
        }
        await tx.competition_clubs.update({
          where: { id: clubEntry.id },
          data: { status: RegistrationStatus.PENDING, rejectionReason: null, reviewedAt: null, reviewedBy: null },
        });
        clubEntry = { ...clubEntry, status: RegistrationStatus.PENDING };
        await tx.audit_logs.create({
          data: {
            actorId: coach.id,
            action: "REAPPLY_CLUB",
            entityType: "competition_club",
            entityId: clubEntry.id,
            beforeData: Prisma.DbNull,
            afterData: { competitionId: competition.id, clubId: club.id, status: RegistrationStatus.PENDING },
          },
        });
      }

      for (const playerId of parsed.data.playerIds) {
        const player = await tx.player_profiles.findFirst({
          where: { id: playerId, clubId: club.id, isActive: true },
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
        });
        if (!player) throw new Error("PLAYER_NOT_IN_CLUB");
        const eligibility = getPlayerRegistrationMissingData(player, player.documents);
        if (!eligibility.eligible) throw new Error(`PLAYER_INCOMPLETE:${player.fullName}`);

        const age = getPlayerAgeForCompetition(player.birthDate, now);
        if (age === null ||
          age < competition.ageCategory.minAge ||
          age > competition.ageCategory.maxAge) {
          throw new Error(`PLAYER_AGE_INVALID:${player.fullName}`);
        }

        const existing = await tx.competition_players.findFirst({
          where: { playerProfileId: playerId, seasonId: competition.seasonId },
          select: {
            id: true,
            competitionId: true,
            competitionClubId: true,
            clubId: true,
            status: true,
            ageAtRegistration: true,
            jerseyNumber: true,
          },
        });
        if (existing) {
          if (
            existing.status === CompetitionPlayerStatus.WITHDRAWN &&
            existing.competitionId === competition.id &&
            existing.clubId === club.id &&
            existing.competitionClubId === clubEntry.id
          ) {
            const reapplied = await tx.competition_players.update({
              where: { id: existing.id },
              data: {
                status: CompetitionPlayerStatus.PENDING,
                jerseyNumber: player.jerseyNumber,
                ageAtRegistration: age,
                registeredAt: now,
                rejectionReason: null,
                reviewedAt: null,
                reviewedBy: null,
              },
              select: { id: true, playerProfileId: true, ageAtRegistration: true, jerseyNumber: true, status: true },
            });
            await tx.audit_logs.create({
              data: {
                actorId: coach.id,
                action: "REAPPLY_PLAYER_REGISTRATION",
                entityType: "competition_player",
                entityId: reapplied.id,
                beforeData: {
                  status: existing.status,
                  ageAtRegistration: existing.ageAtRegistration,
                  jerseyNumber: existing.jerseyNumber,
                },
                afterData: {
                  ...reapplied,
                  competitionId: competition.id,
                  seasonId: competition.seasonId,
                  clubId: club.id,
                },
              },
            });
            continue;
          }
          throw new Error(existing.competitionId === competition.id
            ? "PLAYER_ALREADY_REGISTERED"
            : "PLAYER_IN_OTHER_CATEGORY");
        }

        const registration = await tx.competition_players.create({
          data: {
            competitionId: competition.id,
            competitionClubId: clubEntry.id,
            clubId: club.id,
            playerProfileId: player.id,
            seasonId: competition.seasonId,
            jerseyNumber: player.jerseyNumber,
            ageAtRegistration: age,
            status: CompetitionPlayerStatus.PENDING,
            registeredAt: now,
          },
          select: { id: true, playerProfileId: true, ageAtRegistration: true, status: true },
        });
        await tx.audit_logs.create({
          data: {
            actorId: coach.id,
            action: "SUBMIT_PLAYER_REGISTRATION",
            entityType: "competition_player",
            entityId: registration.id,
            beforeData: Prisma.DbNull,
            afterData: {
              ...registration,
              competitionId: competition.id,
              seasonId: competition.seasonId,
              clubId: club.id,
              categoryAgeRange: { min: competition.ageCategory.minAge, max: competition.ageCategory.maxAge },
            },
          },
        });
      }
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 10000,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { status: "error", message: "Pendaftaran ganda terdeteksi. Pemain atau klub sudah terdaftar." };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { status: "error", message: "Permintaan berubah bersamaan. Muat ulang dan coba lagi." };
    }
    if (error instanceof Error) {
      const messages: Record<string, string> = {
        COACH_ASSIGNMENT_INVALID: "Tidak ada penugasan klub aktif yang valid.",
        COMPETITION_NOT_FOUND: "Kompetisi tidak ditemukan.",
        CATEGORY_NOT_ASSIGNED: "Kompetisi tidak cocok dengan kategori usia penugasan Anda.",
        CATEGORY_INVALID: "Kategori kompetisi tidak aktif atau tidak valid.",
        REGISTRATION_CLOSED: "Pendaftaran kompetisi belum dibuka atau sudah ditutup.",
        CLUB_REGISTRATION_INVALID: "Status pendaftaran klub saat ini tidak memungkinkan penambahan pemain.",
        PLAYER_ALREADY_REGISTERED: "Pemain sudah terdaftar pada kompetisi atau musim ini.",
        PLAYER_IN_OTHER_CATEGORY: "Pemain sudah terdaftar pada kategori lain di musim yang sama.",
        PLAYER_NOT_IN_CLUB: "Pemain tidak berasal dari klub penugasan aktif.",
      };
      if (messages[error.message]) return { status: "error", message: messages[error.message] };
      if (error.message.startsWith("CLUB_MIN_PLAYERS:")) {
        const count = error.message.split(":")[1] ?? "0";
        return {
          status: "error",
          message: `Klub harus memiliki minimal ${MIN_CLUB_ACTIVE_PLAYERS} pemain aktif di Manajemen Pemain untuk mendaftar kompetisi (saat ini ${count} pemain aktif).`,
        };
      }
      if (error.message.startsWith("PLAYER_INCOMPLETE:")) {
        return { status: "error", message: `Biodata atau dokumen ${error.message.split(":")[1]} belum lengkap.` };
      }
      if (error.message.startsWith("PLAYER_AGE_INVALID:")) {
        return { status: "error", message: `Umur ${error.message.split(":")[1]} berada di luar kategori kompetisi.` };
      }
    }
    throw error;
  }

  revalidatePath("/coach/competitions");
  revalidatePath("/admin/competitions");
  return { status: "success", message: "Pendaftaran klub dan pemain berhasil dikirim untuk verifikasi Admin." };
}
