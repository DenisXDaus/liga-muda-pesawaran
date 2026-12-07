"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  createClubSchema,
  type CreateClubFormState,
} from "@/lib/validations/club";
import { updateClubSchema } from "@/lib/validations/club";
import type { UpdateClubFormState } from "@/lib/validations/club";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { assertCloudinaryStorageConfigured, createClubLogoPublicId, removeClubLogo, uploadClubLogo } from "@/lib/player-photo-storage";
import { MAX_PLAYER_PHOTO_SIZE, PlayerUploadValidationError, validatePlayerPhotoFile } from "@/lib/player-upload-validation";

function getOptionalClubLogo(formData: FormData) {
  const values = formData.getAll("logo");
  if (values.length > 1) throw new PlayerUploadValidationError("photo", "Pilih satu file logo.");
  const value = values[0];
  if (value === undefined) return null;
  if (typeof value === "string") {
    if (!value) return null;
    throw new PlayerUploadValidationError("photo", "File logo tidak valid.");
  }
  if (value.size === 0 && value.name === "") return null;
  return value;
}

async function cleanupClubLogo(publicId: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try { await removeClubLogo(publicId); return true; }
    catch { if (attempt === 2) return false; await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1))); }
  }
  return false;
}

function uploadError(message: string): CreateClubFormState {
  return { status: "error", message, fieldErrors: {} };
}

export async function setClubActiveAction(id: string, active: boolean) {
  const admin = await requireRole(UserRole.ADMIN);
  const parsedId = z.string().uuid().safeParse(id);
  if (!parsedId.success || typeof active !== "boolean") {
    return { message: "Data status klub tidak valid.", status: "error" as const };
  }

  const result = await prisma.$transaction(async (transaction) => {
    const before = await transaction.clubs.findUnique({
      where: { id: parsedId.data },
      select: { id: true, name: true, isActive: true },
    });
    if (!before) return "missing" as const;
    if (before.isActive === active) return "unchanged" as const;

    const after = await transaction.clubs.update({
      where: { id: parsedId.data },
      data: { isActive: active },
      select: { id: true, name: true, isActive: true },
    });
    await transaction.audit_logs.create({
      data: {
        actorId: admin.id,
        action: active ? "ACTIVATE" : "ARCHIVE",
        entityType: "club",
        entityId: after.id,
        beforeData: before,
        afterData: after,
      },
    });
    return "updated" as const;
  });

  if (result === "missing") return { message: "Klub tidak ditemukan.", status: "error" as const };
  if (result === "unchanged") {
    return { message: `Status klub sudah ${active ? "aktif" : "nonaktif"}.`, status: "warning" as const };
  }
  revalidatePath("/admin/clubs");
  revalidatePath(`/admin/clubs/${parsedId.data}`);
  return { message: `Klub berhasil ${active ? "diaktifkan" : "dinonaktifkan"}.` };
}

export async function deleteClubAction(id: string) {
  const admin = await requireRole(UserRole.ADMIN);
  const parsedId = z.string().uuid().safeParse(id);
  if (!parsedId.success) return { message: "ID klub tidak valid.", status: "error" as const };
  const result = await prisma.$transaction(async (tx) => {
    const club = await tx.clubs.findUnique({ where: { id: parsedId.data }, select: { id: true, name: true, logoUrl: true, logoPublicId: true, city: true } });
    if (!club) return { deleted: false, message: "Klub tidak ditemukan.", status: "error" as const };
    const [assignments, players, entries] = await Promise.all([
      tx.coach_assignments.count({ where: { clubId: club.id } }),
      tx.player_profiles.count({ where: { clubId: club.id } }),
      tx.competition_clubs.count({ where: { clubId: club.id } }),
    ]);
    if (assignments || players || entries) {
      return {
        deleted: false,
        message: "Klub memiliki relasi atau riwayat sehingga tidak dapat dihapus. Nonaktifkan klub untuk mempertahankan data.",
        status: "error" as const,
      };
    }
    await tx.clubs.delete({ where: { id: club.id } });
    await tx.audit_logs.create({ data: { actorId: admin.id, action: "DELETE", entityType: "club", entityId: club.id, beforeData: { ...club, logoAttached: Boolean(club.logoUrl) }, afterData: { deleted: true } } });
    return { deleted: true as const, logoPublicId: club.logoPublicId };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  if (!result.deleted) return result;
  if (result.logoPublicId && !(await cleanupClubLogo(result.logoPublicId))) {
    return { message: "Klub berhasil dihapus, tetapi logo Cloudinary belum terhapus. Admin perlu mencoba pembersihan ulang.", status: "warning" as const, removed: true };
  }
  return { message: "Klub berhasil dihapus.", removed: true };
}

export async function removeClubLogoAction(id: string) {
  const admin = await requireRole(UserRole.ADMIN);
  const parsedId = z.string().uuid().safeParse(id);
  if (!parsedId.success) {
    return { message: "ID klub tidak valid.", status: "error" as const, removed: false };
  }

  let logoPublicId: string | null = null;
  let legacyLogo = false;
  const result = await prisma.$transaction(async (tx) => {
    const club = await tx.clubs.findUnique({
      where: { id: parsedId.data },
      select: { id: true, logoUrl: true, logoPublicId: true },
    });
    if (!club) return "missing" as const;
    if (!club.logoUrl && !club.logoPublicId) return "none" as const;

    logoPublicId = club.logoPublicId;
    legacyLogo = Boolean(club.logoUrl && !club.logoPublicId);
    await tx.clubs.update({
      where: { id: club.id },
      data: { logoUrl: null, logoPublicId: null },
    });
    await tx.audit_logs.create({
      data: {
        actorId: admin.id,
        action: "DELETE_LOGO",
        entityType: "club",
        entityId: club.id,
        beforeData: { logoAttached: Boolean(club.logoUrl), cloudinaryManaged: Boolean(club.logoPublicId) },
        afterData: { logoAttached: false },
      },
    });
    return "removed" as const;
  });

  if (result === "missing") return { message: "Klub tidak ditemukan.", status: "error" as const, removed: false };
  if (result === "none") return { message: "Klub tidak memiliki logo.", status: "warning" as const, removed: false };

  revalidatePath("/admin/clubs");
  revalidatePath(`/admin/clubs/${parsedId.data}`);
  revalidatePath(`/admin/clubs/${parsedId.data}/edit`);
  if (logoPublicId && !(await cleanupClubLogo(logoPublicId))) {
    return { message: "Logo dihapus dari profil, tetapi file Cloudinary belum terhapus. Hubungi Admin untuk pembersihan ulang.", status: "warning" as const, removed: true };
  }
  if (legacyLogo) {
    return { message: "Logo dihapus dari profil. File lama tidak memiliki ID Cloudinary sehingga tidak dapat dihapus otomatis.", status: "warning" as const, removed: true };
  }
  return { message: "Logo klub berhasil dihapus.", removed: true };
}

export async function createClubAction(
  _previousState: CreateClubFormState,
  formData: FormData,
): Promise<CreateClubFormState> {
  const admin = await requireRole(UserRole.ADMIN);
  const parsed = createClubSchema.safeParse({
    name: formData.get("name"),
    city: formData.get("city"),
    description: formData.get("description"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Periksa kembali data klub yang dimasukkan.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  let logoFile: File | null;
  try { logoFile = getOptionalClubLogo(formData); }
  catch (error) {
    const message = error instanceof PlayerUploadValidationError ? error.message : "File logo tidak valid.";
    return { status: "error", message, fieldErrors: { logo: [message] } };
  }

  let logoUpload: Awaited<ReturnType<typeof validatePlayerPhotoFile>> | null = null;
  if (logoFile) {
    try {
      if (logoFile.size > MAX_PLAYER_PHOTO_SIZE) throw new PlayerUploadValidationError("photo", "Ukuran logo maksimal 5 MB.");
      logoUpload = await validatePlayerPhotoFile(logoFile);
      assertCloudinaryStorageConfigured();
    } catch (error) {
      const message = error instanceof PlayerUploadValidationError ? error.message.replace("foto", "logo") : "Penyimpanan logo belum dikonfigurasi.";
      return { status: "error", message, fieldErrors: { logo: [message] } };
    }
  }

  const clubId = randomUUID();
  const newLogoPublicId = logoUpload ? createClubLogoPublicId(clubId) : null;
  let uploadedLogo: { photoUrl: string; photoPublicId: string } | null = null;
  if (logoUpload && newLogoPublicId) {
    try {
      uploadedLogo = await uploadClubLogo({ body: logoUpload.body, publicId: newLogoPublicId });
      if (uploadedLogo.photoPublicId !== newLogoPublicId || !uploadedLogo.photoUrl.startsWith("https://")) throw new Error("CLUB_LOGO_UPLOAD_INVALID");
    } catch {
      const cleaned = await cleanupClubLogo(newLogoPublicId);
      return uploadError(cleaned ? "Logo belum berhasil diunggah. Klub belum disimpan." : "Upload logo gagal dan pembersihan file sementara belum terkonfirmasi. Hubungi Admin sebelum mencoba lagi.");
    }
  }

  try {
    await prisma.$transaction(async (transaction) => {
      const club = await transaction.clubs.create({
        data: {
          id: clubId,
          name: parsed.data.name,
          logoUrl: uploadedLogo?.photoUrl ?? null,
          logoPublicId: uploadedLogo?.photoPublicId ?? null,
          city: parsed.data.city,
          description: parsed.data.description,
        },
        select: {
          id: true,
          name: true,
          logoUrl: true,
          logoPublicId: true,
          city: true,
          description: true,
          isActive: true,
        },
      });

      await transaction.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "CREATE",
          entityType: "club",
          entityId: club.id,
          beforeData: Prisma.DbNull,
          afterData: {
            id: club.id,
            name: club.name,
            logoUrl: club.logoUrl,
            logoAttached: Boolean(club.logoPublicId),
            city: club.city,
            description: club.description,
            isActive: club.isActive,
          },
        },
      });
    });
  } catch (error) {
    if (newLogoPublicId) {
      let committed: boolean | null;
      try { committed = Boolean(await prisma.clubs.findFirst({ where: { id: clubId, logoPublicId: newLogoPublicId }, select: { id: true } })); }
      catch { committed = null; }
      if (committed) {
        revalidatePath("/admin/clubs");
        redirect("/admin/clubs?created=1");
      }
      if (committed === null) return uploadError("Hasil penyimpanan belum dapat dipastikan. Muat ulang daftar klub sebelum mencoba lagi.");
      const cleaned = await cleanupClubLogo(newLogoPublicId);
      if (!cleaned) return uploadError("Klub belum berhasil disimpan dan logo sementara belum berhasil dibersihkan. Hubungi Admin.");
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        status: "error",
        message: "Nama klub tersebut sudah digunakan.",
        fieldErrors: { name: ["Gunakan nama klub yang berbeda."] },
      };
    }

    return uploadError("Klub belum berhasil disimpan. Silakan coba lagi.");
  }

  revalidatePath("/admin/clubs");
  redirect("/admin/clubs?created=1");
}

export async function updateClubAction(
  id: string,
  _previousState: UpdateClubFormState,
  formData: FormData,
): Promise<UpdateClubFormState> {
  const admin = await requireRole(UserRole.ADMIN);

  const parsedId = z.string().uuid().safeParse(id);

  if (!parsedId.success) {
    return {
      status: "error",
      message: "ID klub tidak valid.",
      fieldErrors: {},
    };
  }

  const parsed = updateClubSchema.safeParse({
    name: formData.get("name"),
    city: formData.get("city"),
    description: formData.get("description"),
    isActive: formData.get("isActive"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Periksa kembali data klub yang dimasukkan.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  let logoFile: File | null;
  try { logoFile = getOptionalClubLogo(formData); }
  catch (error) {
    const message = error instanceof PlayerUploadValidationError ? error.message : "File logo tidak valid.";
    return { status: "error", message, fieldErrors: { logo: [message] } };
  }

  let logoUpload: Awaited<ReturnType<typeof validatePlayerPhotoFile>> | null = null;
  if (logoFile) {
    try {
      if (logoFile.size > MAX_PLAYER_PHOTO_SIZE) throw new PlayerUploadValidationError("photo", "Ukuran logo maksimal 5 MB.");
      logoUpload = await validatePlayerPhotoFile(logoFile);
      assertCloudinaryStorageConfigured();
    } catch (error) {
      const message = error instanceof PlayerUploadValidationError ? error.message.replace("foto", "logo") : "Penyimpanan logo belum dikonfigurasi.";
      return { status: "error", message, fieldErrors: { logo: [message] } };
    }
  }

  const beforeUpload = await prisma.clubs.findUnique({ where: { id: parsedId.data }, select: { id: true } });
  if (!beforeUpload) return { status: "error", message: "Klub tidak ditemukan.", fieldErrors: {} };

  const newLogoPublicId = logoUpload ? createClubLogoPublicId(parsedId.data) : null;
  let uploadedLogo: { photoUrl: string; photoPublicId: string } | null = null;
  if (logoUpload && newLogoPublicId) {
    try {
      uploadedLogo = await uploadClubLogo({ body: logoUpload.body, publicId: newLogoPublicId });
      if (uploadedLogo.photoPublicId !== newLogoPublicId || !uploadedLogo.photoUrl.startsWith("https://")) throw new Error("CLUB_LOGO_UPLOAD_INVALID");
    } catch {
      const cleaned = await cleanupClubLogo(newLogoPublicId);
      return { status: "error", message: cleaned ? "Logo belum berhasil diunggah. Perubahan klub belum disimpan." : "Upload logo gagal dan pembersihan file sementara belum terkonfirmasi. Hubungi Admin sebelum mencoba lagi.", fieldErrors: {} };
    }
  }

  let previousLogoPublicId: string | null = null;

  try {
    const updatedClub = await prisma.$transaction(async (transaction) => {
      const existingClub = await transaction.clubs.findUnique({
        where: { id: parsedId.data },
        select: {
          id: true,
          name: true,
          logoUrl: true,
          logoPublicId: true,
          city: true,
          description: true,
          isActive: true,
        },
      });

      if (!existingClub) return null;
      previousLogoPublicId = existingClub.logoPublicId;

      const club = await transaction.clubs.update({
        where: { id: parsedId.data },
        data: {
          name: parsed.data.name,
          ...(uploadedLogo ? { logoUrl: uploadedLogo.photoUrl, logoPublicId: uploadedLogo.photoPublicId } : {}),
          city: parsed.data.city,
          description: parsed.data.description,
          isActive: parsed.data.isActive,
        },
        select: {
          id: true,
          name: true,
          logoUrl: true,
          logoPublicId: true,
          city: true,
          description: true,
          isActive: true,
        },
      });

      await transaction.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "UPDATE",
          entityType: "club",
          entityId: club.id,
          beforeData: {
            id: existingClub.id,
            name: existingClub.name,
            logoUrl: existingClub.logoUrl,
            logoAttached: Boolean(existingClub.logoUrl),
            city: existingClub.city,
            description: existingClub.description,
            isActive: existingClub.isActive,
          },
          afterData: {
            id: club.id,
            name: club.name,
            logoUrl: club.logoUrl,
            logoAttached: Boolean(club.logoUrl),
            logoChanged: Boolean(uploadedLogo),
            city: club.city,
            description: club.description,
            isActive: club.isActive,
          },
        },
      });

      return club;
    });

    if (!updatedClub) {
      if (newLogoPublicId && !(await cleanupClubLogo(newLogoPublicId))) {
        return { status: "error", message: "Klub tidak ditemukan dan logo sementara belum berhasil dibersihkan. Hubungi Admin.", fieldErrors: {} };
      }
      return {
        status: "error",
        message: "Klub tidak ditemukan.",
        fieldErrors: {},
      };
    }
  } catch (error) {
    if (newLogoPublicId) {
      let committed: boolean | null;
      try { committed = Boolean(await prisma.clubs.findFirst({ where: { id: parsedId.data, logoPublicId: newLogoPublicId }, select: { id: true } })); }
      catch { committed = null; }
      if (committed === null) return { status: "error", message: "Hasil penyimpanan logo belum dapat dipastikan. Muat ulang detail klub sebelum mencoba lagi.", fieldErrors: {} };
      if (committed) {
        const oldLogoCleanupPending = Boolean(previousLogoPublicId && previousLogoPublicId !== newLogoPublicId && !(await cleanupClubLogo(previousLogoPublicId)));
        revalidatePath("/admin/clubs");
        revalidatePath(`/admin/clubs/${parsedId.data}`);
        redirect(`/admin/clubs/${parsedId.data}?updated=1${oldLogoCleanupPending ? "&logoCleanup=pending" : ""}`);
      }
      const cleaned = await cleanupClubLogo(newLogoPublicId);
      if (!cleaned) return { status: "error", message: "Perubahan klub gagal dan logo sementara belum berhasil dibersihkan. Hubungi Admin.", fieldErrors: {} };
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        status: "error",
        message: "Nama klub tersebut sudah digunakan.",
        fieldErrors: {
          name: ["Gunakan nama klub yang berbeda."],
        },
      };
    }

    return {
      status: "error",
      message: "Perubahan klub belum berhasil disimpan. Silakan coba lagi.",
      fieldErrors: {},
    };
  }

  const oldLogoCleanupPending = Boolean(uploadedLogo && previousLogoPublicId && previousLogoPublicId !== uploadedLogo.photoPublicId && !(await cleanupClubLogo(previousLogoPublicId)));
  revalidatePath("/admin/clubs");
  revalidatePath(`/admin/clubs/${parsedId.data}`);

  redirect(`/admin/clubs/${parsedId.data}?updated=1${oldLogoCleanupPending ? "&logoCleanup=pending" : ""}`);
}
