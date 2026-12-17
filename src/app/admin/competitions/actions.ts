"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import {
  CompetitionPlayerStatus,
  CompetitionStatus,
  RegistrationStatus,
  SeasonStatus,
  UserRole,
} from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { MIN_CLUB_ACTIVE_PLAYERS } from "@/lib/club-readiness";
import { getPlayerAgeForCompetition, isCompetitionRegistrationOpen, isPlayerWithinAgeCategory } from "@/lib/competition-rules";
import { isAssignableAgeCategory } from "@/lib/coach-age-category-rules";
import { getPlayerRegistrationMissingData } from "@/lib/competition-registration";
import { prisma } from "@/lib/prisma";
import {
  competitionSchema,
  seasonSchema,
  type CompetitionFormState,
  type SeasonFormState,
} from "@/lib/validations/season-competition";
import { z } from "zod";

const emptySeasonState: SeasonFormState = { status: "idle", message: null, fieldErrors: {} };
const emptyCompetitionState: CompetitionFormState = { status: "idle", message: null, fieldErrors: {} };
const idSchema = z.string().uuid();
const playerRegistrationSchema = z.object({ playerId: z.string().uuid("Pilih pemain yang valid.") });

function seasonInput(formData: FormData) {
  return {
    name: formData.get("name"),
    year: formData.get("year"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
    status: formData.get("status"),
  };
}

function competitionInput(formData: FormData) {
  return {
    name: formData.get("name"),
    seasonId: formData.get("seasonId"),
    ageCategoryId: formData.get("ageCategoryId"),
    description: formData.get("description"),
    matchSystem: formData.get("matchSystem"),
    status: formData.get("status"),
    registrationStartAt: formData.get("registrationStartAt"),
    registrationEndAt: formData.get("registrationEndAt"),
  };
}

function dateOnlyToDate(value: string | null) {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

function revalidateCompetitionPages(id?: string) {
  revalidatePath("/admin/seasons");
  revalidatePath("/admin/competitions");
  revalidatePath("/admin/clubs");
  revalidatePath("/");
  if (id) {
    revalidatePath(`/admin/competitions/${id}`);
    revalidatePath(`/admin/competitions/${id}/edit`);
  }
}

export async function createSeasonAction(_state: SeasonFormState, formData: FormData): Promise<SeasonFormState> {
  const admin = await requireRole(UserRole.ADMIN);
  const parsed = seasonSchema.safeParse(seasonInput(formData));
  if (!parsed.success) {
    return { status: "error", message: "Periksa kembali nama, tahun, dan periode musim.", fieldErrors: parsed.error.flatten().fieldErrors };
  }
  let seasonId: string;
  try {
    seasonId = await prisma.$transaction(async (tx) => {
      const season = await tx.seasons.create({
        data: {
          ...parsed.data,
          startDate: dateOnlyToDate(parsed.data.startDate)!,
          endDate: dateOnlyToDate(parsed.data.endDate)!,
        },
        select: { id: true, name: true, year: true, startDate: true, endDate: true, status: true },
      });
      await tx.audit_logs.create({
        data: { actorId: admin.id, action: "CREATE", entityType: "season", entityId: season.id, beforeData: Prisma.DbNull, afterData: season },
      });
      return season.id;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ...emptySeasonState, status: "error", message: "Nama periode musim sudah digunakan." };
    }
    throw error;
  }
  revalidateCompetitionPages();
  redirect(`/admin/seasons/${seasonId}?created=1`);
}

export async function updateSeasonAction(id: string, _state: SeasonFormState, formData: FormData): Promise<SeasonFormState> {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return { ...emptySeasonState, status: "error", message: "ID musim tidak valid." };
  const parsed = seasonSchema.safeParse(seasonInput(formData));
  if (!parsed.success) {
    return { status: "error", message: "Periksa kembali nama, tahun, dan periode musim.", fieldErrors: parsed.error.flatten().fieldErrors };
  }
  try {
    const result = await prisma.$transaction(async (tx) => {
      const before = await tx.seasons.findUnique({
        where: { id },
        select: { id: true, name: true, year: true, startDate: true, endDate: true, status: true },
      });
      if (!before) return "missing" as const;
      const relatedCount = await tx.competitions.count({ where: { seasonId: id } });
      const periodChanged =
        before.year !== parsed.data.year ||
        before.startDate.toISOString().slice(0, 10) !== parsed.data.startDate ||
        before.endDate.toISOString().slice(0, 10) !== parsed.data.endDate;
      if (relatedCount && periodChanged) return "period-locked" as const;
      const after = await tx.seasons.update({
        where: { id },
        data: {
          ...parsed.data,
          startDate: dateOnlyToDate(parsed.data.startDate)!,
          endDate: dateOnlyToDate(parsed.data.endDate)!,
        },
        select: { id: true, name: true, year: true, startDate: true, endDate: true, status: true },
      });
      await tx.audit_logs.create({
        data: { actorId: admin.id, action: "UPDATE", entityType: "season", entityId: id, beforeData: before, afterData: after },
      });
      return "updated" as const;
    });
    if (result === "missing") return { ...emptySeasonState, status: "error", message: "Musim tidak ditemukan." };
    if (result === "period-locked") return { ...emptySeasonState, status: "error", message: "Periode dan tahun tidak dapat diubah setelah musim memiliki kompetisi. Ubah nama atau status untuk mempertahankan konsistensi riwayat." };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ...emptySeasonState, status: "error", message: "Nama periode musim sudah digunakan." };
    }
    throw error;
  }
  revalidateCompetitionPages();
  redirect(`/admin/seasons/${id}?updated=1`);
}

export async function setSeasonStatusAction(id: string, status: SeasonStatus) {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success || !Object.values(SeasonStatus).includes(status)) {
    return { message: "Data status musim tidak valid.", status: "error" as const };
  }
  const result = await prisma.$transaction(async (tx) => {
    const before = await tx.seasons.findUnique({ where: { id }, select: { id: true, name: true, year: true, status: true } });
    if (!before) return "missing" as const;
    if (before.status === status) return "unchanged" as const;
    const after = await tx.seasons.update({ where: { id }, data: { status }, select: { id: true, name: true, year: true, status: true } });
    await tx.audit_logs.create({ data: { actorId: admin.id, action: status === SeasonStatus.COMPLETED || status === SeasonStatus.CANCELLED ? "CLOSE" : "UPDATE_STATUS", entityType: "season", entityId: id, beforeData: before, afterData: after } });
    return "updated" as const;
  });
  if (result === "missing") return { message: "Musim tidak ditemukan.", status: "error" as const };
  if (result === "unchanged") return { message: `Status musim sudah ${seasonStatusLabel(status)}.`, status: "warning" as const };
  revalidateCompetitionPages();
  return { message: `Musim berhasil diubah menjadi ${seasonStatusLabel(status)}.` };
}

export async function deleteSeasonAction(id: string) {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return { message: "ID musim tidak valid.", status: "error" as const };
  try {
    const result = await prisma.$transaction(async (tx) => {
      const season = await tx.seasons.findUnique({ where: { id }, select: { id: true, name: true, year: true, startDate: true, endDate: true, status: true } });
      if (!season) return "missing" as const;
      const [competitions, registrations] = await Promise.all([
        tx.competitions.count({ where: { seasonId: id } }),
        tx.competition_players.count({ where: { seasonId: id } }),
      ]);
      if (competitions || registrations) return "in-use" as const;
      await tx.seasons.delete({ where: { id } });
      await tx.audit_logs.create({ data: { actorId: admin.id, action: "DELETE", entityType: "season", entityId: id, beforeData: season, afterData: { deleted: true } } });
      return "deleted" as const;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (result === "missing") return { message: "Musim tidak ditemukan.", status: "error" as const };
    if (result === "in-use") return { message: "Musim memiliki kompetisi atau registrasi pemain. Penghapusan ditolak; tandai musim selesai atau dibatalkan agar riwayat tetap tersimpan.", status: "warning" as const };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return { message: "Musim masih memiliki relasi. Penghapusan ditolak agar riwayat kompetisi tetap tersimpan.", status: "warning" as const };
    }
    throw error;
  }
  revalidateCompetitionPages();
  return { message: "Musim berhasil dihapus.", removed: true };
}

async function validateCompetitionReferences(
  db: Pick<Prisma.TransactionClient, "seasons" | "age_categories">,
  seasonId: string,
  ageCategoryId: string,
  allowExisting = false,
) {
  const season = await db.seasons.findUnique({ where: { id: seasonId }, select: { id: true, status: true } });
  if (!season) return { error: "Musim tidak ditemukan." };
  const category = await db.age_categories.findUnique({
    where: { id: ageCategoryId },
    select: { id: true, code: true, minAge: true, maxAge: true, isActive: true },
  });
  if (!category) return { error: "Kategori usia tidak ditemukan." };
  if (!isAssignableAgeCategory(category) && !allowExisting) {
    return { error: "Kategori usia harus aktif dan memiliki kode serta rentang umur valid." };
  }
  if (season.status !== SeasonStatus.PLANNED && season.status !== SeasonStatus.ACTIVE && !allowExisting) {
    return { error: "Kompetisi baru hanya dapat memakai musim yang direncanakan atau sedang aktif." };
  }
  return { season, category };
}

function categoryStatusAllowsCompetition(category: { code: string | null; minAge: number; maxAge: number; isActive: boolean }, status: CompetitionStatus) {
  return status !== CompetitionStatus.REGISTRATION && status !== CompetitionStatus.ACTIVE || isAssignableAgeCategory(category);
}

export async function createCompetitionAction(_state: CompetitionFormState, formData: FormData): Promise<CompetitionFormState> {
  const admin = await requireRole(UserRole.ADMIN);
  const parsed = competitionSchema.safeParse(competitionInput(formData));
  if (!parsed.success) return { status: "error", message: "Periksa nama, musim, kategori, dan periode pendaftaran.", fieldErrors: parsed.error.flatten().fieldErrors };
  let competitionId: string;
  try {
    const result = await prisma.$transaction(async (tx) => {
      const references = await validateCompetitionReferences(tx, parsed.data.seasonId, parsed.data.ageCategoryId);
      if ("error" in references) return { kind: "error" as const, message: references.error ?? "Referensi musim atau kategori tidak valid." };
      if (!categoryStatusAllowsCompetition(references.category, parsed.data.status)) {
        return { kind: "error" as const, message: "Kategori harus aktif dan valid sebelum kompetisi dibuka untuk pendaftaran atau diaktifkan." };
      }
      const competition = await tx.competitions.create({
        data: {
          ...parsed.data,
          registrationStartAt: dateOnlyToDate(parsed.data.registrationStartAt),
          registrationEndAt: dateOnlyToDate(parsed.data.registrationEndAt),
        },
        select: { id: true, name: true, seasonId: true, ageCategoryId: true, status: true, matchSystem: true, registrationStartAt: true, registrationEndAt: true },
      });
      await tx.audit_logs.create({ data: { actorId: admin.id, action: "CREATE", entityType: "competition", entityId: competition.id, beforeData: Prisma.DbNull, afterData: competition } });
      return { kind: "created" as const, competitionId: competition.id };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (result.kind === "error") return { ...emptyCompetitionState, status: "error", message: result.message };
    competitionId = result.competitionId;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ...emptyCompetitionState, status: "error", message: "Kompetisi untuk kategori ini sudah ada pada musim tersebut." };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { ...emptyCompetitionState, status: "error", message: "Data musim atau kategori berubah bersamaan. Muat ulang lalu coba lagi." };
    }
    throw error;
  }
  revalidateCompetitionPages(competitionId);
  redirect(`/admin/competitions/${competitionId}?created=1`);
}

export async function updateCompetitionAction(id: string, _state: CompetitionFormState, formData: FormData): Promise<CompetitionFormState> {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return { ...emptyCompetitionState, status: "error", message: "ID kompetisi tidak valid." };
  const parsed = competitionSchema.safeParse(competitionInput(formData));
  if (!parsed.success) return { status: "error", message: "Periksa nama, musim, kategori, dan periode pendaftaran.", fieldErrors: parsed.error.flatten().fieldErrors };
  try {
    const result = await prisma.$transaction(async (tx) => {
      const before = await tx.competitions.findUnique({
        where: { id },
        select: {
          id: true, name: true, description: true, seasonId: true, ageCategoryId: true,
          status: true, matchSystem: true, registrationStartAt: true, registrationEndAt: true,
          season: { select: { status: true } },
          ageCategory: { select: { code: true, minAge: true, maxAge: true, isActive: true } },
        },
      });
      if (!before) return { error: "Kompetisi tidak ditemukan." };
      const structuralChange = before.seasonId !== parsed.data.seasonId || before.ageCategoryId !== parsed.data.ageCategoryId;
      const [clubEntries, players, matches, standings, adjustments] = structuralChange
        ? await Promise.all([
          tx.competition_clubs.count({ where: { competitionId: id } }),
          tx.competition_players.count({ where: { competitionId: id } }),
          tx.matches.count({ where: { competitionId: id } }),
          tx.standings.count({ where: { competitionId: id } }),
          tx.standing_adjustments.count({ where: { competitionId: id } }),
        ])
        : [0, 0, 0, 0, 0];
      if (clubEntries + players + matches + standings + adjustments > 0) {
        return { error: "Musim atau kategori tidak dapat diganti setelah kompetisi memiliki peserta atau data pertandingan/klasemen." };
      }
      const sameSeason = before.seasonId === parsed.data.seasonId;
      const sameCategory = before.ageCategoryId === parsed.data.ageCategoryId;
      const references = await validateCompetitionReferences(tx, parsed.data.seasonId, parsed.data.ageCategoryId, sameSeason && sameCategory);
      if ("error" in references) return { error: references.error };
      const category = sameCategory ? before.ageCategory : references.category;
      const preservesExistingCategoryStatus = sameSeason && sameCategory && before.status === parsed.data.status;
      if (!categoryStatusAllowsCompetition(category, parsed.data.status) && !preservesExistingCategoryStatus) {
        return { error: "Kategori harus aktif dan valid sebelum kompetisi dibuka untuk pendaftaran atau diaktifkan." };
      }
      if ((parsed.data.status === CompetitionStatus.REGISTRATION || parsed.data.status === CompetitionStatus.ACTIVE) &&
        before.status !== parsed.data.status &&
        references.season.status !== SeasonStatus.PLANNED &&
        references.season.status !== SeasonStatus.ACTIVE) {
        return { error: "Musim yang selesai atau dibatalkan tidak dapat membuka atau mengaktifkan kompetisi." };
      }
      const after = await tx.competitions.update({
        where: { id },
        data: {
          ...parsed.data,
          registrationStartAt: dateOnlyToDate(parsed.data.registrationStartAt),
          registrationEndAt: dateOnlyToDate(parsed.data.registrationEndAt),
        },
        select: { id: true, name: true, description: true, seasonId: true, ageCategoryId: true, status: true, matchSystem: true, registrationStartAt: true, registrationEndAt: true },
      });
      await tx.audit_logs.create({ data: { actorId: admin.id, action: "UPDATE", entityType: "competition", entityId: id, beforeData: before, afterData: after } });
      return { updated: true as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if ("error" in result && result.error) return { ...emptyCompetitionState, status: "error", message: result.error };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ...emptyCompetitionState, status: "error", message: "Kompetisi untuk kategori ini sudah ada pada musim tersebut." };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { ...emptyCompetitionState, status: "error", message: "Data kompetisi berubah bersamaan. Muat ulang halaman lalu coba lagi." };
    }
    throw error;
  }
  revalidateCompetitionPages(id);
  redirect(`/admin/competitions/${id}?updated=1`);
}

export async function setCompetitionStatusAction(id: string, status: CompetitionStatus) {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success || !Object.values(CompetitionStatus).includes(status)) {
    return { message: "Data status kompetisi tidak valid.", status: "error" as const };
  }
  let result: "missing" | "unchanged" | "invalid-reference" | "updated";
  try {
    result = await prisma.$transaction(async (tx) => {
      const before = await tx.competitions.findUnique({
        where: { id },
        select: {
          id: true, name: true, status: true,
          season: { select: { status: true } },
          ageCategory: { select: { code: true, minAge: true, maxAge: true, isActive: true } },
        },
      });
      if (!before) return "missing" as const;
      if (before.status === status) return "unchanged" as const;
      if ((status === CompetitionStatus.REGISTRATION || status === CompetitionStatus.ACTIVE) &&
        (before.season.status === SeasonStatus.COMPLETED || before.season.status === SeasonStatus.CANCELLED ||
          !isAssignableAgeCategory(before.ageCategory))) return "invalid-reference" as const;
      const after = await tx.competitions.update({ where: { id }, data: { status }, select: { id: true, name: true, status: true } });
      await tx.audit_logs.create({ data: { actorId: admin.id, action: "UPDATE_STATUS", entityType: "competition", entityId: id, beforeData: { name: before.name, status: before.status }, afterData: after } });
      return "updated" as const;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { message: "Data kompetisi berubah bersamaan. Muat ulang halaman lalu coba lagi.", status: "error" as const };
    }
    throw error;
  }
  if (result === "missing") return { message: "Kompetisi tidak ditemukan.", status: "error" as const };
  if (result === "unchanged") return { message: "Status kompetisi tidak berubah.", status: "warning" as const };
  if (result === "invalid-reference") return { message: "Kompetisi tidak dapat dibuka atau diaktifkan karena musim selesai/dibatalkan atau kategori usia tidak aktif dan valid.", status: "error" as const };
  revalidateCompetitionPages(id);
  return { message: `Status kompetisi berhasil diubah menjadi ${competitionStatusLabel(status)}.` };
}

export async function deleteCompetitionAction(id: string) {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return { message: "ID kompetisi tidak valid.", status: "error" as const };
  try {
    const result = await prisma.$transaction(async (tx) => {
      const competition = await tx.competitions.findUnique({
        where: { id },
        select: { id: true, name: true, seasonId: true, ageCategoryId: true, status: true },
      });
      if (!competition) return "missing" as const;
      const [entries, players, matches, standings, adjustments] = await Promise.all([
        tx.competition_clubs.count({ where: { competitionId: id } }),
        tx.competition_players.count({ where: { competitionId: id } }),
        tx.matches.count({ where: { competitionId: id } }),
        tx.standings.count({ where: { competitionId: id } }),
        tx.standing_adjustments.count({ where: { competitionId: id } }),
      ]);
      if (entries + players + matches + standings + adjustments > 0) return "in-use" as const;
      await tx.competitions.delete({ where: { id } });
      await tx.audit_logs.create({ data: { actorId: admin.id, action: "DELETE", entityType: "competition", entityId: id, beforeData: competition, afterData: { deleted: true } } });
      return "deleted" as const;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (result === "missing") return { message: "Kompetisi tidak ditemukan.", status: "error" as const };
    if (result === "in-use") return { message: "Kompetisi memiliki peserta atau riwayat pertandingan/klasemen. Penghapusan ditolak; ubah status menjadi selesai atau dibatalkan.", status: "warning" as const };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return { message: "Kompetisi masih memiliki relasi. Penghapusan ditolak agar seluruh riwayat tetap tersimpan.", status: "warning" as const };
    }
    throw error;
  }
  revalidateCompetitionPages();
  return { message: "Kompetisi berhasil dihapus.", removed: true };
}

export async function createCompetitionClubAction(
  competitionId: string,
  _state: { message: string | null; error: boolean },
  formData: FormData,
) {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(competitionId).success) return { message: "ID kompetisi tidak valid.", error: true };
  const clubId = idSchema.safeParse(formData.get("clubId"));
  if (!clubId.success) return { message: "Pilih klub yang valid.", error: true };
  try {
    await prisma.$transaction(async (tx) => {
      const competition = await tx.competitions.findUnique({
        where: { id: competitionId },
        select: {
          id: true, name: true, status: true, registrationStartAt: true, registrationEndAt: true,
          season: { select: { status: true } },
          ageCategory: { select: { code: true, minAge: true, maxAge: true, isActive: true } },
        },
      });
      if (!competition) throw new Error("COMPETITION_NOT_FOUND");
      const canAdd = competition.status === CompetitionStatus.DRAFT ||
        isCompetitionRegistrationOpen(competition.status, competition.season.status, competition.registrationStartAt, competition.registrationEndAt);
      if (!canAdd || competition.season.status === SeasonStatus.COMPLETED || competition.season.status === SeasonStatus.CANCELLED) {
        throw new Error("CLUB_REGISTRATION_CLOSED");
      }
      if (!isAssignableAgeCategory(competition.ageCategory)) throw new Error("AGE_CATEGORY_INVALID");
      const club = await tx.clubs.findFirst({ where: { id: clubId.data, isActive: true }, select: { id: true, name: true } });
      if (!club) throw new Error("CLUB_NOT_AVAILABLE");
      const activePlayerCount = await tx.player_profiles.count({
        where: { clubId: club.id, isActive: true },
      });
      if (activePlayerCount < MIN_CLUB_ACTIVE_PLAYERS) {
        throw new Error(`CLUB_MIN_PLAYERS:${activePlayerCount}`);
      }
      const entry = await tx.competition_clubs.create({
        data: { competitionId, clubId: club.id, status: RegistrationStatus.PENDING },
        select: { id: true, clubId: true, status: true, registeredAt: true },
      });
      await tx.audit_logs.create({
        data: { actorId: admin.id, action: "REGISTER_CLUB", entityType: "competition_club", entityId: entry.id, beforeData: Prisma.DbNull, afterData: { ...entry, competitionId, clubName: club.name } },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error && error.message === "COMPETITION_NOT_FOUND") return { message: "Kompetisi tidak ditemukan.", error: true };
    if (error instanceof Error && error.message === "CLUB_REGISTRATION_CLOSED") return { message: "Pendaftaran klub belum dibuka atau musim sudah ditutup.", error: true };
    if (error instanceof Error && error.message === "AGE_CATEGORY_INVALID") return { message: "Kategori kompetisi tidak aktif atau tidak valid.", error: true };
    if (error instanceof Error && error.message === "CLUB_NOT_AVAILABLE") return { message: "Klub tidak ditemukan atau sedang nonaktif.", error: true };
    if (error instanceof Error && error.message.startsWith("CLUB_MIN_PLAYERS:")) {
      const count = error.message.split(":")[1] ?? "0";
      return {
        message: `Klub belum memenuhi syarat minimal ${MIN_CLUB_ACTIVE_PLAYERS} pemain aktif (saat ini ${count} pemain aktif di Manajemen Pemain).`,
        error: true,
      };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { message: "Klub sudah terdaftar pada kompetisi ini. Ubah status entri yang ada jika perlu.", error: true };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { message: "Pendaftaran berubah bersamaan. Muat ulang lalu coba lagi.", error: true };
    throw error;
  }
  revalidateCompetitionPages(competitionId);
  return { message: "Klub berhasil ditambahkan dengan status menunggu persetujuan.", error: false };
}

const allowedEntryTransitions: Record<RegistrationStatus, RegistrationStatus[]> = {
  PENDING: [RegistrationStatus.APPROVED, RegistrationStatus.REJECTED, RegistrationStatus.WITHDRAWN],
  APPROVED: [RegistrationStatus.WITHDRAWN],
  REJECTED: [RegistrationStatus.PENDING, RegistrationStatus.WITHDRAWN],
  WITHDRAWN: [RegistrationStatus.PENDING],
};

export async function setCompetitionClubStatusAction(entryId: string, status: RegistrationStatus, rejectionReason?: string) {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(entryId).success || !Object.values(RegistrationStatus).includes(status)) {
    return { message: "Data pendaftaran klub tidak valid.", status: "error" as const };
  }
  const reason = rejectionReason?.trim().slice(0, 2000) ?? "";
  if (status === RegistrationStatus.REJECTED && reason.length < 3) {
    return { message: "Alasan penolakan pendaftaran klub wajib diisi.", status: "error" as const };
  }
  let result: "missing" | "unchanged" | "invalid-transition" | "approval-not-allowed" | "min-players-not-met" | { competitionId: string };
  try {
    result = await prisma.$transaction(async (tx) => {
      const before = await tx.competition_clubs.findUnique({
        where: { id: entryId },
        select: {
          id: true, competitionId: true, clubId: true, status: true,
          club: { select: { name: true, isActive: true } },
          competition: {
            select: {
              status: true, registrationStartAt: true, registrationEndAt: true,
              season: { select: { status: true } },
              ageCategory: { select: { code: true, minAge: true, maxAge: true, isActive: true } },
            },
          },
        },
      });
      if (!before) return "missing" as const;
      if (before.status === status) return "unchanged" as const;
      if (!allowedEntryTransitions[before.status].includes(status)) return "invalid-transition" as const;
      if (status === RegistrationStatus.APPROVED && (
        !before.club.isActive ||
        !isCompetitionRegistrationOpen(
          before.competition.status,
          before.competition.season.status,
          before.competition.registrationStartAt,
          before.competition.registrationEndAt,
        ) ||
        !isAssignableAgeCategory(before.competition.ageCategory)
      )) return "approval-not-allowed" as const;
      if (status === RegistrationStatus.APPROVED) {
        const activePlayerCount = await tx.player_profiles.count({
          where: { clubId: before.clubId, isActive: true },
        });
        if (activePlayerCount < MIN_CLUB_ACTIVE_PLAYERS) return "min-players-not-met" as const;
      }
      const after = await tx.competition_clubs.update({
        where: { id: entryId },
        data: {
          status,
          rejectionReason: status === RegistrationStatus.REJECTED ? reason : null,
          reviewedAt: new Date(),
          reviewedBy: admin.id,
        },
        select: { id: true, competitionId: true, clubId: true, status: true, rejectionReason: true, reviewedAt: true },
      });
      if (status === RegistrationStatus.REJECTED) {
        await tx.competition_players.updateMany({
          where: { competitionClubId: entryId },
          data: { status: CompetitionPlayerStatus.REJECTED, rejectionReason: `Pendaftaran klub ditolak: ${reason}`, reviewedAt: new Date(), reviewedBy: admin.id },
        });
      } else if (status === RegistrationStatus.WITHDRAWN) {
        await tx.competition_players.updateMany({
          where: { competitionClubId: entryId },
          data: { status: CompetitionPlayerStatus.WITHDRAWN, rejectionReason: reason || null, reviewedAt: new Date(), reviewedBy: admin.id },
        });
      } else if (status === RegistrationStatus.PENDING) {
        await tx.competition_players.updateMany({
          where: { competitionClubId: entryId, status: { in: [CompetitionPlayerStatus.REJECTED, CompetitionPlayerStatus.WITHDRAWN] } },
          data: { status: CompetitionPlayerStatus.PENDING, rejectionReason: null, reviewedAt: null, reviewedBy: null },
        });
      }
      await tx.audit_logs.create({ data: { actorId: admin.id, action: "UPDATE_REGISTRATION_STATUS", entityType: "competition_club", entityId: entryId, beforeData: before, afterData: after } });
      return { competitionId: before.competitionId } as const;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { message: "Pendaftaran berubah bersamaan. Muat ulang halaman lalu coba lagi.", status: "error" as const };
    }
    throw error;
  }
  if (result === "missing") return { message: "Pendaftaran klub tidak ditemukan.", status: "error" as const };
  if (result === "unchanged") return { message: "Status pendaftaran tidak berubah.", status: "warning" as const };
  if (result === "invalid-transition") return { message: "Perubahan status ini tidak diizinkan. Gunakan perubahan status yang sesuai agar riwayat tetap konsisten.", status: "error" as const };
  if (result === "approval-not-allowed") return { message: "Klub hanya dapat disetujui saat pendaftaran kompetisi terbuka, klub masih aktif, dan kategori kompetisi valid.", status: "error" as const };
  if (result === "min-players-not-met") return { message: `Klub belum memenuhi syarat minimal ${MIN_CLUB_ACTIVE_PLAYERS} pemain aktif di Manajemen Pemain sehingga belum dapat disetujui.`, status: "error" as const };
  revalidateCompetitionPages(result.competitionId);
  return { message: `Status pendaftaran berhasil diubah menjadi ${registrationStatusLabel(status)}.` };
}

export async function setCompetitionPlayerStatusAction(
  registrationId: string,
  status: CompetitionPlayerStatus,
  rejectionReason?: string,
) {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(registrationId).success ||
    (status !== CompetitionPlayerStatus.PENDING &&
      status !== CompetitionPlayerStatus.APPROVED &&
      status !== CompetitionPlayerStatus.REJECTED &&
      status !== CompetitionPlayerStatus.WITHDRAWN)) {
    return { message: "Status registrasi pemain tidak valid.", status: "error" as const };
  }
  const reason = rejectionReason?.trim().slice(0, 2000) ?? "";
  if (status === CompetitionPlayerStatus.REJECTED && reason.length < 3) {
    return { message: "Alasan penolakan pemain wajib diisi.", status: "error" as const };
  }
  try {
    const result = await prisma.$transaction(async (tx) => {
      const before = await tx.competition_players.findUnique({
        where: { id: registrationId },
        select: {
          id: true,
          competitionId: true,
          competitionClubId: true,
          clubId: true,
          playerProfileId: true,
          seasonId: true,
          status: true,
          ageAtRegistration: true,
          registeredAt: true,
          competitionClub: { select: { status: true } },
          competition: {
            select: {
              ageCategory: { select: { id: true, code: true, name: true, minAge: true, maxAge: true, isActive: true } },
            },
          },
          playerProfile: {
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
              isActive: true,
              clubId: true,
              documents: {
                where: { deletedAt: null },
                orderBy: { createdAt: "desc" },
                select: { type: true, status: true, createdAt: true },
              },
            },
          },
        },
      });
      if (!before) return "missing" as const;
      if (status === CompetitionPlayerStatus.APPROVED) {
        if (before.competitionClub.status !== RegistrationStatus.APPROVED) return "club-not-approved" as const;
        if (!before.playerProfile.isActive || before.playerProfile.clubId !== before.clubId) return "player-transfered" as const;
        if (!isAssignableAgeCategory(before.competition.ageCategory)) return "category-invalid" as const;
        const eligibility = getPlayerRegistrationMissingData(before.playerProfile, before.playerProfile.documents);
        if (!eligibility.eligible) return "player-incomplete" as const;
        const currentAge = getPlayerAgeForCompetition(before.playerProfile.birthDate);
        if (currentAge === null ||
          currentAge < before.competition.ageCategory.minAge ||
          currentAge > before.competition.ageCategory.maxAge) return "age-invalid" as const;
      }
      const after = await tx.competition_players.update({
        where: { id: registrationId },
        data: {
          status,
          rejectionReason: status === CompetitionPlayerStatus.REJECTED ? reason : null,
          reviewedAt: new Date(),
          reviewedBy: admin.id,
        },
        select: { id: true, status: true, rejectionReason: true, reviewedAt: true },
      });
      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "UPDATE_PLAYER_REGISTRATION_STATUS",
          entityType: "competition_player",
          entityId: registrationId,
          beforeData: { status: before.status, rejectionReason: null },
          afterData: after,
        },
      });
      return { competitionId: before.competitionId } as const;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (result === "missing") return { message: "Registrasi pemain tidak ditemukan.", status: "error" as const };
    if (result === "club-not-approved") return { message: "Pendaftaran klub harus disetujui sebelum pemain disetujui.", status: "error" as const };
    if (result === "player-transfered") return { message: "Pemain sudah tidak aktif atau telah pindah klub. Registrasi historis tetap disimpan.", status: "error" as const };
    if (result === "category-invalid") return { message: "Kategori usia kompetisi tidak valid atau tidak aktif.", status: "error" as const };
    if (result === "player-incomplete") return { message: "Biodata atau dokumen pemain tidak lagi memenuhi syarat.", status: "error" as const };
    if (result === "age-invalid") return { message: "Umur saat ini di luar rentang kategori kompetisi. Snapshot umur lama tetap dipertahankan.", status: "error" as const };
    revalidateCompetitionPages(result.competitionId);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { message: "Registrasi pemain berubah bersamaan. Muat ulang lalu coba lagi.", status: "error" as const };
    }
    throw error;
  }
  return {
    message: status === CompetitionPlayerStatus.APPROVED
      ? "Pemain disetujui sebagai peserta kompetisi."
      : status === CompetitionPlayerStatus.REJECTED
        ? "Pemain ditolak dengan alasan tercatat."
        : "Status registrasi pemain diperbarui.",
  };
}

export async function registerCompetitionPlayerAction(
  competitionId: string,
  _state: { message: string | null; error: boolean },
  formData: FormData,
) {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(competitionId).success) return { message: "ID kompetisi tidak valid.", error: true };
  const parsedPlayer = playerRegistrationSchema.safeParse({ playerId: formData.get("playerId") });
  if (!parsedPlayer.success) return { message: parsedPlayer.error.issues[0]?.message ?? "Pilih pemain yang valid.", error: true };
  const now = new Date();
  try {
    await prisma.$transaction(async (tx) => {
      const competition = await tx.competitions.findUnique({
        where: { id: competitionId },
        select: {
          id: true, seasonId: true, status: true,
          registrationStartAt: true, registrationEndAt: true,
          season: { select: { status: true } },
          ageCategory: { select: { code: true, minAge: true, maxAge: true, isActive: true } },
          clubs: { where: { status: RegistrationStatus.APPROVED }, select: { id: true, clubId: true } },
        },
      });
      if (!competition) throw new Error("COMPETITION_NOT_FOUND");
      if (!isCompetitionRegistrationOpen(competition.status, competition.season.status, competition.registrationStartAt, competition.registrationEndAt, now)) {
        throw new Error("PLAYER_REGISTRATION_CLOSED");
      }
      if (!isAssignableAgeCategory(competition.ageCategory)) throw new Error("AGE_CATEGORY_INVALID");
      const approvedEntry = competition.clubs.find(({ clubId }) => Boolean(clubId));
      if (!approvedEntry) throw new Error("NO_APPROVED_CLUBS");
      const existing = await tx.competition_players.findFirst({
        where: { playerProfileId: parsedPlayer.data.playerId, seasonId: competition.seasonId },
        select: { id: true, competitionId: true, status: true },
      });
      if (existing) throw new Error(existing.competitionId === competitionId ? "PLAYER_ALREADY_REGISTERED" : "PLAYER_IN_OTHER_CATEGORY");
      const player = await tx.player_profiles.findFirst({
        where: {
          id: parsedPlayer.data.playerId,
          isActive: true,
          clubId: { in: competition.clubs.map(({ clubId }) => clubId) },
        },
        select: {
          id: true,
          fullName: true,
          clubId: true,
          birthDate: true,
          photoUrl: true,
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
      if (!player) throw new Error("PLAYER_NOT_ELIGIBLE");
      const eligibility = getPlayerRegistrationMissingData(player, player.documents);
      if (!eligibility.eligible) throw new Error("PLAYER_INCOMPLETE");
      const age = getPlayerAgeForCompetition(player.birthDate, now);
      if (age === null || !isPlayerWithinAgeCategory(player.birthDate, competition.ageCategory.minAge, competition.ageCategory.maxAge, now)) {
        throw new Error("PLAYER_AGE_INVALID");
      }
      const entry = competition.clubs.find(({ clubId }) => clubId === player.clubId);
      if (!entry) throw new Error("PLAYER_NOT_ELIGIBLE");
      const registration = await tx.competition_players.create({
        data: {
          competitionId: competition.id,
          competitionClubId: entry.id,
          clubId: player.clubId,
          playerProfileId: player.id,
          seasonId: competition.seasonId,
          jerseyNumber: player.jerseyNumber,
          ageAtRegistration: age,
          status: CompetitionPlayerStatus.APPROVED,
          registeredAt: now,
        },
        select: { id: true, playerProfileId: true, clubId: true, ageAtRegistration: true, status: true, registeredAt: true },
      });
      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "REGISTER_PLAYER",
          entityType: "competition_player",
          entityId: registration.id,
          beforeData: Prisma.DbNull,
          afterData: { ...registration, competitionId: competition.id, seasonId: competition.seasonId, categoryAgeRange: { min: competition.ageCategory.minAge, max: competition.ageCategory.maxAge } },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error && error.message === "COMPETITION_NOT_FOUND") return { message: "Kompetisi tidak ditemukan.", error: true };
    if (error instanceof Error && error.message === "PLAYER_REGISTRATION_CLOSED") return { message: "Pendaftaran pemain belum dibuka, sudah ditutup, atau musim sudah selesai.", error: true };
    if (error instanceof Error && error.message === "AGE_CATEGORY_INVALID") return { message: "Kategori usia kompetisi tidak aktif atau tidak valid.", error: true };
    if (error instanceof Error && error.message === "NO_APPROVED_CLUBS") return { message: "Belum ada klub yang disetujui sebagai peserta kompetisi.", error: true };
    if (error instanceof Error && error.message === "PLAYER_ALREADY_REGISTERED") return { message: "Pemain sudah terdaftar pada kompetisi ini.", error: true };
    if (error instanceof Error && error.message === "PLAYER_IN_OTHER_CATEGORY") return { message: "Pemain sudah terdaftar pada kategori lain di musim yang sama. Perpindahan kategori tidak dilakukan otomatis.", error: true };
    if (error instanceof Error && error.message === "PLAYER_NOT_ELIGIBLE") return { message: "Pemain harus aktif dan berasal dari klub peserta yang disetujui.", error: true };
    if (error instanceof Error && error.message === "PLAYER_INCOMPLETE") return { message: "Biodata atau dokumen pemain belum memenuhi syarat registrasi.", error: true };
    if (error instanceof Error && error.message === "PLAYER_AGE_INVALID") return { message: "Umur pemain berada di luar rentang resmi kategori kompetisi saat pendaftaran.", error: true };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { message: "Pemain sudah terdaftar pada kompetisi atau musim ini.", error: true };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { message: "Data berubah bersamaan. Muat ulang kompetisi lalu coba lagi.", error: true };
    throw error;
  }
  revalidateCompetitionPages(competitionId);
  return { message: "Pemain berhasil didaftarkan. Snapshot umur disimpan dan tidak berubah.", error: false };
}

function seasonStatusLabel(status: SeasonStatus) {
  return status === SeasonStatus.PLANNED ? "direncanakan" : status === SeasonStatus.ACTIVE ? "aktif" : status === SeasonStatus.COMPLETED ? "selesai" : "dibatalkan";
}

function competitionStatusLabel(status: CompetitionStatus) {
  return status === CompetitionStatus.DRAFT ? "draf" : status === CompetitionStatus.REGISTRATION ? "pendaftaran" : status === CompetitionStatus.ACTIVE ? "aktif" : status === CompetitionStatus.COMPLETED ? "selesai" : "dibatalkan";
}

function registrationStatusLabel(status: RegistrationStatus) {
  return status === RegistrationStatus.PENDING ? "menunggu" : status === RegistrationStatus.APPROVED ? "disetujui" : status === RegistrationStatus.REJECTED ? "ditolak" : "ditarik";
}
