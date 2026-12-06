"use server";

import { revalidatePath } from "next/cache";
import { UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { playerSelfProfileSchema, type PlayerSelfProfileState } from "@/lib/validations/player";
import { assertPlayerPhotoStorageConfigured, createPlayerPhotoPublicId, removePlayerPhoto, uploadPlayerPhoto } from "@/lib/player-photo-storage";
import { getOptionalUpload, MAX_PLAYER_PHOTO_SIZE, PlayerUploadValidationError, validatePlayerPhotoFile } from "@/lib/player-upload-validation";

const emptyState: PlayerSelfProfileState = { status: "idle", message: null, fieldErrors: {} };

export async function removeOwnPlayerPhotoAction() {
  const playerUser = await requireRole(UserRole.PLAYER);
  let photoPublicId: string | null = null;
  const removed = await prisma.$transaction(async (tx) => {
    const profile = await tx.player_profiles.findFirst({
      where: { userId: playerUser.id, isActive: true },
      select: { id: true, photoUrl: true, photoPublicId: true },
    });
    if (!profile) throw new Error("Player profile not found.");
    if (!profile.photoUrl && !profile.photoPublicId) return false;

    photoPublicId = profile.photoPublicId;
    await tx.player_profiles.update({
      where: { id: profile.id },
      data: { photoUrl: null, photoPublicId: null },
    });
    await tx.audit_logs.create({
      data: {
        actorId: playerUser.id,
        action: "DELETE_OWN_PHOTO",
        entityType: "player",
        entityId: profile.id,
        beforeData: {
          photoAttached: Boolean(profile.photoUrl),
          cloudinaryManaged: Boolean(profile.photoPublicId),
        },
        afterData: { photoAttached: false },
      },
    });
    return true;
  });

  if (!removed) return { message: "Profil Anda tidak memiliki foto.", removed: false };
  revalidatePath("/player");
  revalidatePath("/player/profile");
  revalidatePath("/player/profile/edit");
  if (photoPublicId) {
    if (!(await removePhotoWithRetry(photoPublicId))) {
      return {
        message: "Foto dihapus dari profil, tetapi file Cloudinary belum terhapus. Hubungi Admin untuk pembersihan ulang.",
        status: "warning" as const,
        removed: true,
      };
    }
  }
  return {
    message: photoPublicId
      ? "Foto profil berhasil dihapus."
      : "Foto dihapus dari profil. File lama tidak memiliki ID Cloudinary sehingga tidak dapat dihapus otomatis.",
    ...(photoPublicId ? {} : { status: "warning" as const }),
    removed: true,
  };
}

function photoError(message: string): PlayerSelfProfileState {
  return { ...emptyState, status: "error", message, fieldErrors: { photo: [message] } };
}

async function removePhotoWithRetry(publicId: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try { await removePlayerPhoto(publicId); return true; }
    catch { if (attempt === 2) return false; await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1))); }
  }
  return false;
}

export async function updateOwnPlayerProfileAction(
  _state: PlayerSelfProfileState,
  formData: FormData,
): Promise<PlayerSelfProfileState> {
  const playerUser = await requireRole(UserRole.PLAYER);
  const parsed = playerSelfProfileSchema.safeParse({
    fullName: formData.get("fullName"),
    birthDate: formData.get("birthDate"),
    nis: formData.get("nis"),
    nisn: formData.get("nisn"),
    school: formData.get("school"),
    address: formData.get("address"),
    guardianName: formData.get("guardianName"),
    guardianPhone: formData.get("guardianPhone"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Periksa kembali biodata Anda.", fieldErrors: parsed.error.flatten().fieldErrors };
  }

  let photoFile: File | null;
  try { photoFile = getOptionalUpload(formData, "photo"); }
  catch (error) {
    if (error instanceof PlayerUploadValidationError) return photoError(error.message);
    return photoError("File foto tidak valid.");
  }

  let photoUpload: Awaited<ReturnType<typeof validatePlayerPhotoFile>> | null = null;
  if (photoFile) {
    try {
      if (photoFile.size > MAX_PLAYER_PHOTO_SIZE) throw new PlayerUploadValidationError("photo", "Ukuran foto maksimal 5 MB.");
      photoUpload = await validatePlayerPhotoFile(photoFile);
      assertPlayerPhotoStorageConfigured();
    } catch (error) {
      if (error instanceof PlayerUploadValidationError) return photoError(error.message);
      return { ...emptyState, status: "error", message: "Penyimpanan foto belum tersedia. Perubahan biodata belum disimpan." };
    }
  }

  const current = await prisma.player_profiles.findFirst({
    where: { userId: playerUser.id, isActive: true },
    select: { id: true, fullName: true, birthDate: true, photoUrl: true, photoPublicId: true, nis: true, nisn: true, school: true, address: true, guardianName: true, guardianPhone: true },
  });
  if (!current) return { ...emptyState, status: "error", message: "Profil Player tidak ditemukan atau sedang diarsipkan." };

  const input = parsed.data;
  const changedFields = (Object.keys(input) as (keyof typeof input)[]).filter((field) => {
    if (field === "birthDate") return current.birthDate.toISOString().slice(0, 10) !== input.birthDate;
    return current[field] !== input[field];
  });

  const newPhotoPublicId = photoUpload ? createPlayerPhotoPublicId(current.id) : null;
  let uploadedPhoto: { photoUrl: string; photoPublicId: string } | null = null;
  if (photoUpload && newPhotoPublicId) {
    try {
      uploadedPhoto = await uploadPlayerPhoto({ body: photoUpload.body, publicId: newPhotoPublicId });
      if (uploadedPhoto.photoPublicId !== newPhotoPublicId || !uploadedPhoto.photoUrl.startsWith("https://")) throw new Error("PLAYER_PHOTO_UPLOAD_INVALID");
    } catch {
      const cleaned = await removePhotoWithRetry(newPhotoPublicId);
      return { ...emptyState, status: "error", message: cleaned ? "Foto belum berhasil diunggah. Biodata belum disimpan." : "Upload foto gagal dan pembersihan file sementara belum terkonfirmasi. Hubungi Admin sebelum mencoba lagi." };
    }
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.player_profiles.update({
        where: { id: current.id, userId: playerUser.id, isActive: true },
        data: { ...input, birthDate: new Date(`${input.birthDate}T00:00:00.000Z`), ...(uploadedPhoto ? { photoUrl: uploadedPhoto.photoUrl, photoPublicId: uploadedPhoto.photoPublicId } : {}) },
      });
      await tx.users.update({ where: { id: playerUser.id }, data: { fullName: input.fullName } });
      if (changedFields.length || uploadedPhoto) {
        await tx.audit_logs.create({
          data: {
            actorId: playerUser.id,
            action: "UPDATE_SELF_BIODATA",
            entityType: "player",
            entityId: current.id,
            beforeData: { changedFields, photoAttached: Boolean(current.photoUrl) },
            afterData: { changedFields, photoAttached: Boolean(uploadedPhoto?.photoUrl ?? current.photoUrl), photoChanged: Boolean(uploadedPhoto) },
          },
        });
      }
    });
  } catch {
    if (newPhotoPublicId) {
      let photoCommitted: boolean | null;
      try {
        photoCommitted = Boolean(await prisma.player_profiles.findFirst({ where: { id: current.id, userId: playerUser.id, photoPublicId: newPhotoPublicId }, select: { id: true } }));
      } catch { photoCommitted = null; }
      if (photoCommitted === null) return { ...emptyState, status: "error", message: "Hasil penyimpanan foto belum dapat dipastikan. Muat ulang profil sebelum mencoba lagi." };
      if (!photoCommitted) {
        const cleaned = await removePhotoWithRetry(newPhotoPublicId);
        return { ...emptyState, status: "error", message: cleaned ? "Biodata belum berhasil disimpan. Foto baru sudah dibersihkan." : "Biodata belum berhasil disimpan dan foto sementara belum berhasil dibersihkan. Hubungi Admin." };
      }
    } else {
      return { ...emptyState, status: "error", message: "Biodata belum berhasil disimpan. Silakan coba lagi." };
    }
  }

  revalidatePath("/player");
  revalidatePath("/player/profile/edit");
  const oldPhotoCleanupPending = Boolean(uploadedPhoto && current.photoPublicId && current.photoPublicId !== uploadedPhoto.photoPublicId && !(await removePhotoWithRetry(current.photoPublicId)));
  return { status: "success", message: `Biodata berhasil diperbarui.${oldPhotoCleanupPending ? " Foto lama belum berhasil dibersihkan; hubungi Admin." : ""}`, fieldErrors: {} };
}
