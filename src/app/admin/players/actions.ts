"use server";

import { createHash, randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { PlayerDocumentStatus, PlayerDocumentType, UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canCoachManagePlayer } from "@/lib/coach-age-categories";
import { createPlayerSchema, playerAccountSchema, playerInvitationSchema, playerSchema, type PlayerFormState } from "@/lib/validations/player";
import { assertPlayerPhotoStorageConfigured, createPlayerPhotoPublicId, removePlayerPhoto, uploadPlayerPhoto } from "@/lib/player-photo-storage";
import { getOptionalUpload, MAX_PLAYER_PHOTO_SIZE, MAX_PLAYER_UPLOAD_SIZE, PlayerUploadValidationError, validatePlayerDocumentFile, validatePlayerPhotoFile, type PlayerUploadField } from "@/lib/player-upload-validation";
import { assertPrivatePlayerDocumentStorageConfigured, putPrivatePlayerDocument, removePrivatePlayerDocument } from "@/lib/player-document-storage";
import { z } from "zod";

const emptyState: PlayerFormState = { status: "idle", message: null, fieldErrors: {} };
const idSchema = z.string().uuid();
const cloudinaryStorageConfigMessage =
  "Penyimpanan foto belum aktif. Pastikan Vercel Production memiliki CLOUDINARY_URL atau ketiga variabel CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, dan CLOUDINARY_API_SECRET, lalu deploy ulang.";
const documentUploadTypes = [
  [PlayerDocumentType.DIPLOMA, "document_DIPLOMA"],
  [PlayerDocumentType.REPORT_CARD, "document_REPORT_CARD"],
  [PlayerDocumentType.BIRTH_CERTIFICATE, "document_BIRTH_CERTIFICATE"],
  [PlayerDocumentType.FAMILY_CARD, "document_FAMILY_CARD"],
  [PlayerDocumentType.NIS_SUPPORT, "document_NIS_SUPPORT"],
] as const;

type PendingPlayerDocument = {
  type: PlayerDocumentType;
  key: string;
  contentType: string;
  sizeBytes: number;
};

function fieldError(field: PlayerUploadField, message: string): PlayerFormState {
  return { status: "error", message, fieldErrors: { [field]: [message] } };
}

function storageError(message: string): PlayerFormState {
  return { ...emptyState, status: "error", message };
}

async function cleanupPlayerUploads(keys: string[], photoPublicId: string | null) {
  const tasks: Promise<boolean>[] = keys.map(async (key) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try { await removePrivatePlayerDocument(key); return true; }
      catch { if (attempt === 2) return false; await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1))); }
    }
    return false;
  });
  if (photoPublicId) tasks.push((async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try { await removePlayerPhoto(photoPublicId); return true; }
      catch { if (attempt === 2) return false; await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1))); }
    }
    return false;
  })());
  const results = await Promise.all(tasks);
  return results.every(Boolean);
}

async function isRetryOfPlayerCreation(playerId: string, actorId: string) {
  const [profile, audit] = await Promise.all([
    prisma.player_profiles.findUnique({ where: { id: playerId }, select: { id: true, clubId: true } }),
    prisma.audit_logs.findFirst({ where: { actorId, action: "CREATE", entityType: "player", entityId: playerId }, select: { id: true } }),
  ]);
  return Boolean(profile && audit);
}

async function assertCanManageClub(clubId: string, userId: string, role: UserRole, allowInactive = false) {
  const club = await prisma.clubs.findFirst({
    where: { id: clubId, ...(role === UserRole.COACH || !allowInactive ? { isActive: true } : {}), ...(role === UserRole.COACH ? { assignments: { some: { coach: { userId }, endedAt: null } } } : {}) },
    select: { id: true },
  });
  return Boolean(club);
}

async function assertCanManagePlayer(playerId: string, userId: string, role: UserRole) {
  const player = await prisma.player_profiles.findFirst({
    where: { id: playerId, ...(role === UserRole.COACH ? { isActive: true, club: { isActive: true, assignments: { some: { coach: { userId }, endedAt: null } } } } : {}) },
    select: { id: true, clubId: true, birthDate: true, userId: true, isActive: true, photoUrl: true, photoPublicId: true },
  });
  if (player && role === UserRole.COACH && !(await canCoachManagePlayer(prisma, userId, player))) return null;
  return player;
}

export async function createPlayerAction(_state: PlayerFormState, formData: FormData): Promise<PlayerFormState> {
  const actor = await requireRole(UserRole.ADMIN, UserRole.COACH);
  const submission = idSchema.safeParse(formData.get("submissionId"));
  if (!submission.success) return { ...emptyState, status: "error", message: "Formulir kedaluwarsa. Muat ulang halaman lalu coba lagi." };
  const playerId = submission.data;
  const basePath = actor.role === UserRole.ADMIN ? "/admin/players" : "/coach/players";
  if (await isRetryOfPlayerCreation(playerId, actor.id)) {
    redirect(`${basePath}/${playerId}?created=1`);
  }

  const formValues = Object.fromEntries(formData);
  delete formValues.photo;
  delete formValues.submissionId;
  for (const [, field] of documentUploadTypes) delete formValues[field];
  const parsed = createPlayerSchema.safeParse(formValues);
  if (!parsed.success) return { status: "error", message: "Periksa kembali data pemain.", fieldErrors: parsed.error.flatten().fieldErrors };
  if (parsed.data.password && Buffer.byteLength(parsed.data.password, "utf8") > 72) return { ...emptyState, status: "error", message: "Password awal terlalu panjang." };
  if (!(await assertCanManageClub(parsed.data.clubId, actor.id, actor.role))) return { ...emptyState, status: "error", message: "Klub tidak tersedia atau Anda tidak memiliki akses." };
  const birthDate = new Date(`${parsed.data.birthDate}T00:00:00.000Z`);
  if (actor.role === UserRole.COACH && !(await canCoachManagePlayer(prisma, actor.id, { clubId: parsed.data.clubId, birthDate }))) {
    return { ...emptyState, status: "error", message: "Tanggal lahir tidak sesuai dengan kategori usia yang ditugaskan kepada Anda di klub ini." };
  }

  let photoFile: File | null;
  const selectedDocuments: { type: PlayerDocumentType; file: File }[] = [];
  try {
    photoFile = getOptionalUpload(formData, "photo");
    for (const [type, field] of documentUploadTypes) {
      const file = getOptionalUpload(formData, field);
      if (file) selectedDocuments.push({ type, file });
    }
  } catch (error) {
    if (error instanceof PlayerUploadValidationError) return fieldError(error.field, error.message);
    return { ...emptyState, status: "error", message: "File upload tidak valid." };
  }

  const selectedBytes = (photoFile?.size ?? 0) + selectedDocuments.reduce((total, item) => total + item.file.size, 0);
  if (selectedBytes > MAX_PLAYER_UPLOAD_SIZE) return { ...emptyState, status: "error", message: "Total ukuran foto dan dokumen maksimal 20 MB." };

  let photoUpload: Awaited<ReturnType<typeof validatePlayerPhotoFile>> | null = null;
  const documentUploads: { type: PlayerDocumentType; upload: Awaited<ReturnType<typeof validatePlayerDocumentFile>> }[] = [];
  try {
    if (photoFile) {
      if (photoFile.size > MAX_PLAYER_PHOTO_SIZE) throw new PlayerUploadValidationError("photo", "Ukuran foto maksimal 5 MB.");
      photoUpload = await validatePlayerPhotoFile(photoFile);
    }
    for (const { type, file } of selectedDocuments) {
      documentUploads.push({ type, upload: await validatePlayerDocumentFile(file, type) });
    }
  } catch (error) {
    if (error instanceof PlayerUploadValidationError) return fieldError(error.field, error.message);
    return { ...emptyState, status: "error", message: "File belum dapat dibaca. Pilih ulang file lalu coba lagi." };
  }

  if (photoFile) {
    try {
      assertPlayerPhotoStorageConfigured();
    } catch {
      return storageError(cloudinaryStorageConfigMessage);
    }
  }
  if (selectedDocuments.length) {
    try {
      assertPrivatePlayerDocumentStorageConfigured();
    } catch {
      return storageError("Penyimpanan dokumen Backblaze B2 belum dikonfigurasi. Admin perlu memeriksa pengaturan penyimpanan dokumen di Vercel.");
    }
  }

  const passwordHash = parsed.data.password ? await hash(parsed.data.password, 12) : null;
  const uploadKeys: string[] = [];
  const pendingDocuments: PendingPlayerDocument[] = [];
  const newPhotoPublicId = photoUpload ? createPlayerPhotoPublicId(playerId) : null;
  let uploadedPhoto: { photoUrl: string; photoPublicId: string } | null = null;
  try {
    if (photoUpload && newPhotoPublicId) {
      uploadedPhoto = await uploadPlayerPhoto({ body: photoUpload.body, publicId: newPhotoPublicId });
      if (uploadedPhoto.photoPublicId !== newPhotoPublicId || !uploadedPhoto.photoUrl.startsWith("https://")) throw new Error("PLAYER_PHOTO_UPLOAD_INVALID");
    }
    for (const { type, upload } of documentUploads) {
      const key = `players/${playerId}/documents/${type}/${randomUUID()}${upload.extension}`;
      uploadKeys.push(key);
      await putPrivatePlayerDocument({ key, body: upload.body, contentType: upload.contentType });
      pendingDocuments.push({ type, key, contentType: upload.contentType, sizeBytes: upload.body.byteLength });
    }

    await prisma.$transaction(async (tx) => {
      const club = await tx.clubs.findFirst({ where: { id: parsed.data.clubId, isActive: true, ...(actor.role === UserRole.COACH ? { assignments: { some: { endedAt: null, coach: { userId: actor.id } } } } : {}) }, select: { id: true } });
      if (!club) throw new Error("CLUB_NOT_AVAILABLE");
      if (actor.role === UserRole.COACH && !(await canCoachManagePlayer(tx, actor.id, { clubId: parsed.data.clubId, birthDate }))) {
        throw new Error("COACH_CATEGORY_SCOPE");
      }
      const created = await tx.player_profiles.create({ data: { id: playerId, fullName: parsed.data.fullName, clubId: parsed.data.clubId, birthDate, position: parsed.data.position, jerseyNumber: parsed.data.jerseyNumber, school: parsed.data.school, photoUrl: uploadedPhoto?.photoUrl ?? null, photoPublicId: uploadedPhoto?.photoPublicId ?? null, nis: parsed.data.nis, nisn: parsed.data.nisn, address: parsed.data.address, guardianName: parsed.data.guardianName, guardianPhone: parsed.data.guardianPhone }, select: { id: true, fullName: true, clubId: true, birthDate: true, position: true, jerseyNumber: true, school: true, nis: true, nisn: true } });
      await tx.audit_logs.create({ data: { actorId: actor.id, action: "CREATE", entityType: "player", entityId: created.id, beforeData: Prisma.DbNull, afterData: { ...created, photoAttached: Boolean(uploadedPhoto) } } });
      if (parsed.data.email && passwordHash) {
        const user = await tx.users.create({ data: { fullName: created.fullName, email: parsed.data.email, passwordHash, role: UserRole.PLAYER, isActive: true }, select: { id: true } });
        await tx.player_profiles.update({ where: { id: created.id }, data: { userId: user.id } });
        await tx.audit_logs.create({ data: { actorId: actor.id, action: "CREATE_ACCOUNT", entityType: "player", entityId: created.id, beforeData: Prisma.DbNull, afterData: { userId: user.id, role: UserRole.PLAYER, email: parsed.data.email, isActive: true } } });
      }
      for (const document of pendingDocuments) {
        const saved = await tx.player_documents.create({
          data: { playerId: created.id, type: document.type, storageKey: document.key, contentType: document.contentType, sizeBytes: document.sizeBytes, uploadedBy: actor.id, status: PlayerDocumentStatus.PENDING },
          select: { id: true, type: true, contentType: true, sizeBytes: true, status: true },
        });
        await tx.audit_logs.create({ data: { actorId: actor.id, action: "UPLOAD_DOCUMENT", entityType: "player_document", entityId: saved.id, beforeData: Prisma.DbNull, afterData: { type: saved.type, contentType: saved.contentType, sizeBytes: saved.sizeBytes, status: saved.status } } });
      }
      return created.id;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    let committed: boolean | null;
    try { committed = await isRetryOfPlayerCreation(playerId, actor.id); }
    catch { committed = null; }
    if (committed) redirect(`${basePath}/${playerId}?created=1`);
    if (committed === null) return { ...emptyState, status: "error", message: "Hasil penyimpanan belum dapat dipastikan. Muat ulang daftar pemain sebelum mencoba lagi." };

    const cleaned = await cleanupPlayerUploads(uploadKeys, newPhotoPublicId);
    if (!cleaned) return { ...emptyState, status: "error", message: "Penyimpanan gagal dan pembersihan file sementara belum terkonfirmasi. Hubungi Admin sebelum mengulang upload." };
    if (error instanceof Error && error.message === "CLUB_NOT_AVAILABLE") return { ...emptyState, status: "error", message: "Klub tidak tersedia atau Anda tidak memiliki akses." };
    if (error instanceof Error && error.message === "COACH_CATEGORY_SCOPE") return { ...emptyState, status: "error", message: "Tanggal lahir tidak sesuai dengan kategori usia yang ditugaskan kepada Anda di klub ini." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") return { ...emptyState, status: "error", message: "Klub tidak ditemukan." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ...emptyState, status: "error", message: "Email tersebut sudah digunakan.", fieldErrors: { email: ["Gunakan email yang berbeda."] } };
    }
    return { ...emptyState, status: "error", message: "Pemain dan upload belum berhasil disimpan. File sementara sudah dibersihkan; silakan periksa data lalu coba lagi." };
  }
  revalidatePath(basePath);
  redirect(`${basePath}/${playerId}?created=1`);
}

export async function updatePlayerAction(id: string, _state: PlayerFormState, formData: FormData): Promise<PlayerFormState> {
  const actor = await requireRole(UserRole.ADMIN, UserRole.COACH);
  if (!idSchema.safeParse(id).success) return { ...emptyState, status: "error", message: "ID pemain tidak valid." };
  const formValues = Object.fromEntries(formData);
  delete formValues.photo;
  const parsed = playerSchema.safeParse(formValues);
  if (!parsed.success) return { status: "error", message: "Periksa kembali data pemain.", fieldErrors: parsed.error.flatten().fieldErrors };
  const current = await assertCanManagePlayer(id, actor.id, actor.role);
  if (!current) return { ...emptyState, status: "error", message: "Pemain tidak ditemukan atau Anda tidak memiliki akses." };
  if (!(await assertCanManageClub(parsed.data.clubId, actor.id, actor.role, actor.role === UserRole.ADMIN && parsed.data.clubId === current.clubId))) return { ...emptyState, status: "error", message: "Klub tidak tersedia atau Anda tidak memiliki akses." };
  const nextBirthDate = new Date(`${parsed.data.birthDate}T00:00:00.000Z`);
  if (actor.role === UserRole.COACH && !(await canCoachManagePlayer(prisma, actor.id, { clubId: parsed.data.clubId, birthDate: nextBirthDate }))) {
    return { ...emptyState, status: "error", message: "Tanggal lahir atau klub tujuan tidak sesuai dengan kategori usia yang ditugaskan kepada Anda." };
  }

  let photoFile: File | null;
  try { photoFile = getOptionalUpload(formData, "photo"); }
  catch (error) {
    if (error instanceof PlayerUploadValidationError) return fieldError(error.field, error.message);
    return { ...emptyState, status: "error", message: "File foto tidak valid." };
  }
  let photoUpload: Awaited<ReturnType<typeof validatePlayerPhotoFile>> | null = null;
  if (photoFile) {
    try { photoUpload = await validatePlayerPhotoFile(photoFile); }
    catch (error) {
      if (error instanceof PlayerUploadValidationError) return fieldError(error.field, error.message);
      return { ...emptyState, status: "error", message: "Foto belum dapat dibaca. Pilih ulang file lalu coba lagi." };
    }
  }
  try { if (photoFile) assertPlayerPhotoStorageConfigured(); }
  catch { return storageError(cloudinaryStorageConfigMessage); }

  const basePath = actor.role === UserRole.ADMIN ? "/admin/players" : "/coach/players";
  const newPhotoPublicId = photoUpload ? createPlayerPhotoPublicId(id) : null;
  let uploadedPhoto: { photoUrl: string; photoPublicId: string } | null = null;
  let oldPhotoPublicId: string | null = null;
  try {
    if (photoUpload && newPhotoPublicId) {
      uploadedPhoto = await uploadPlayerPhoto({ body: photoUpload.body, publicId: newPhotoPublicId });
      if (uploadedPhoto.photoPublicId !== newPhotoPublicId || !uploadedPhoto.photoUrl.startsWith("https://")) throw new Error("PLAYER_PHOTO_UPLOAD_INVALID");
    }
    await prisma.$transaction(async (tx) => {
      const before = await tx.player_profiles.findFirst({ where: { id, ...(actor.role === UserRole.COACH ? { isActive: true, club: { isActive: true, assignments: { some: { endedAt: null, coach: { userId: actor.id } } } } } : {}) }, select: { id: true, userId: true, fullName: true, clubId: true, birthDate: true, position: true, jerseyNumber: true, school: true, photoUrl: true, photoPublicId: true, nis: true, nisn: true, isActive: true, address: true, guardianName: true, guardianPhone: true } });
      if (!before) throw new Error("PLAYER_NOT_FOUND");
      if (actor.role === UserRole.COACH && !(await canCoachManagePlayer(tx, actor.id, before))) throw new Error("COACH_SCOPE_REVOKED");
      oldPhotoPublicId = before.photoPublicId;
      const targetClub = await tx.clubs.findFirst({ where: { id: parsed.data.clubId, ...(actor.role === UserRole.COACH || parsed.data.clubId !== before.clubId ? { isActive: true } : {}), ...(actor.role === UserRole.COACH ? { assignments: { some: { endedAt: null, coach: { userId: actor.id } } } } : {}) }, select: { id: true } });
      if (!targetClub) throw new Error("CLUB_NOT_AVAILABLE");
      if (actor.role === UserRole.COACH && !(await canCoachManagePlayer(tx, actor.id, { clubId: parsed.data.clubId, birthDate: nextBirthDate }))) {
        throw new Error("COACH_CATEGORY_SCOPE");
      }
      if (before.clubId !== parsed.data.clubId && await tx.competition_players.count({ where: { playerProfileId: id } })) throw new Error("PLAYER_HAS_REGISTRATIONS");
      const after = await tx.player_profiles.update({ where: { id }, data: { ...parsed.data, birthDate: nextBirthDate, ...(uploadedPhoto ? { photoUrl: uploadedPhoto.photoUrl, photoPublicId: uploadedPhoto.photoPublicId } : {}) }, select: { id: true, fullName: true, clubId: true, birthDate: true, position: true, jerseyNumber: true, school: true, photoUrl: true, nis: true, nisn: true } });
      if (before.userId) await tx.users.update({ where: { id: before.userId }, data: { fullName: parsed.data.fullName } });
      const sensitiveFieldsChanged = [
        before.address !== parsed.data.address ? "address" : null,
        before.guardianName !== parsed.data.guardianName ? "guardianName" : null,
        before.guardianPhone !== parsed.data.guardianPhone ? "guardianPhone" : null,
      ].filter((field): field is string => field !== null);
      const safeBefore = {
        id: before.id,
        fullName: before.fullName,
        clubId: before.clubId,
        birthDate: before.birthDate,
        position: before.position,
        jerseyNumber: before.jerseyNumber,
        school: before.school,
        photoUrl: before.photoUrl,
        nis: before.nis,
        nisn: before.nisn,
      };
      await tx.audit_logs.create({ data: { actorId: actor.id, action: "UPDATE", entityType: "player", entityId: id, beforeData: { ...safeBefore, photoAttached: Boolean(before.photoUrl) }, afterData: { ...after, photoAttached: Boolean(after.photoUrl), photoChanged: Boolean(uploadedPhoto), sensitiveFieldsChanged } } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (newPhotoPublicId) {
      let photoCommitted: boolean | null;
      try {
        photoCommitted = Boolean(await prisma.player_profiles.findFirst({
          where: { id, photoPublicId: newPhotoPublicId },
          select: { id: true },
        }));
      } catch {
        photoCommitted = null;
      }
      if (photoCommitted) {
        if (oldPhotoPublicId && oldPhotoPublicId !== newPhotoPublicId) {
          const oldPhotoCleanupPending = !(await cleanupPlayerUploads([], oldPhotoPublicId));
          revalidatePath(basePath);
          revalidatePath(`${basePath}/${id}`);
          redirect(`${basePath}/${id}?updated=1${oldPhotoCleanupPending ? "&photoCleanup=pending" : ""}`);
        }
        revalidatePath(basePath);
        revalidatePath(`${basePath}/${id}`);
        redirect(`${basePath}/${id}?updated=1`);
      }
      if (photoCommitted === null) return { ...emptyState, status: "error", message: "Hasil penyimpanan foto belum dapat dipastikan. Muat ulang detail pemain sebelum mencoba lagi." };
    }
    const cleaned = await cleanupPlayerUploads([], newPhotoPublicId);
    if (!cleaned) return { ...emptyState, status: "error", message: "Perubahan belum tersimpan dan pembersihan foto baru belum terkonfirmasi. Hubungi Admin sebelum mencoba lagi." };
    if (error instanceof Error && error.message === "CLUB_NOT_AVAILABLE") return { ...emptyState, status: "error", message: "Klub tidak tersedia atau Anda tidak memiliki akses." };
    if (error instanceof Error && error.message === "PLAYER_NOT_FOUND") return { ...emptyState, status: "error", message: "Pemain tidak ditemukan." };
    if (error instanceof Error && error.message === "COACH_SCOPE_REVOKED") return { ...emptyState, status: "error", message: "Pemain tidak lagi berada dalam penugasan kategori usia Anda." };
    if (error instanceof Error && error.message === "COACH_CATEGORY_SCOPE") return { ...emptyState, status: "error", message: "Tanggal lahir atau klub tujuan tidak sesuai dengan kategori usia yang ditugaskan kepada Anda." };
    if (error instanceof Error && error.message === "PLAYER_HAS_REGISTRATIONS") return { ...emptyState, status: "error", message: "Klub tidak dapat diganti karena pemain sudah memiliki riwayat pendaftaran kompetisi." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") return { ...emptyState, status: "error", message: "Klub tidak ditemukan." };
    return { ...emptyState, status: "error", message: "Perubahan biodata belum berhasil disimpan." };
  }
  let oldPhotoCleanupPending = false;
  if (uploadedPhoto && oldPhotoPublicId && oldPhotoPublicId !== uploadedPhoto.photoPublicId) {
    oldPhotoCleanupPending = !(await cleanupPlayerUploads([], oldPhotoPublicId));
  }
  revalidatePath(basePath);
  revalidatePath(`${basePath}/${id}`);
  redirect(`${basePath}/${id}?updated=1${oldPhotoCleanupPending ? "&photoCleanup=pending" : ""}`);
}

export async function removePlayerPhotoAction(id: string) {
  const actor = await requireRole(UserRole.ADMIN, UserRole.COACH);
  if (!idSchema.safeParse(id).success) {
    return { message: "ID pemain tidak valid.", status: "warning" as const, removed: false };
  }

  let photoPublicId: string | null = null;
  let legacyPhoto = false;
  const removed = await prisma.$transaction(async (tx) => {
    const player = await tx.player_profiles.findFirst({
      where: {
        id,
        ...(actor.role === UserRole.COACH
          ? {
              isActive: true,
              club: {
                isActive: true,
                assignments: {
                  some: { endedAt: null, coach: { userId: actor.id } },
                },
              },
            }
          : {}),
      },
      select: { id: true, clubId: true, birthDate: true, photoUrl: true, photoPublicId: true },
    });
    if (!player) throw new Error("Player not found or inaccessible.");
    if (actor.role === UserRole.COACH && !(await canCoachManagePlayer(tx, actor.id, player))) throw new Error("Player not found or inaccessible.");
    if (!player.photoUrl && !player.photoPublicId) return false;

    photoPublicId = player.photoPublicId;
    legacyPhoto = Boolean(player.photoUrl && !player.photoPublicId);
    await tx.player_profiles.update({
      where: { id: player.id },
      data: { photoUrl: null, photoPublicId: null },
    });
    await tx.audit_logs.create({
      data: {
        actorId: actor.id,
        action: "DELETE_PHOTO",
        entityType: "player",
        entityId: player.id,
        beforeData: {
          photoAttached: Boolean(player.photoUrl),
          cloudinaryManaged: Boolean(player.photoPublicId),
        },
        afterData: { photoAttached: false },
      },
    });
    return true;
  });

  if (!removed) return { message: "Pemain tidak memiliki foto.", removed: false };

  revalidatePath("/admin/players");
  revalidatePath(`/admin/players/${id}`);
  revalidatePath(`/admin/players/${id}/edit`);
  revalidatePath("/coach/players");
  revalidatePath(`/coach/players/${id}`);
  revalidatePath(`/coach/players/${id}/edit`);
  revalidatePath("/player");
  revalidatePath("/player/profile");
  if (photoPublicId && !(await cleanupPlayerUploads([], photoPublicId))) {
    return { message: "Foto dihapus dari profil, tetapi file Cloudinary belum terhapus. Hubungi Admin untuk pembersihan ulang.", status: "warning" as const, removed: true };
  }
  if (legacyPhoto) {
    return { message: "Foto dihapus dari profil. File lama tidak memiliki ID Cloudinary sehingga tidak dapat dihapus otomatis.", status: "warning" as const, removed: true };
  }
  return { message: "Foto pemain berhasil dihapus.", removed: true };
}

export async function setPlayerAccountActiveAction(id: string, active: boolean) {
  const actor = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success || typeof active !== "boolean") return;
  const profile = await prisma.player_profiles.findUnique({ where: { id }, select: { id: true, isActive: true, userId: true, user: { select: { isActive: true } } } });
  if (!profile?.userId || !profile.user) return;
  if (active && !profile.isActive) return;
  await prisma.$transaction(async (tx) => {
    await tx.users.update({ where: { id: profile.userId! }, data: { isActive: active } });
    await tx.audit_logs.create({ data: { actorId: actor.id, action: active ? "ACTIVATE_ACCOUNT" : "DEACTIVATE_ACCOUNT", entityType: "player", entityId: id, beforeData: { accountActive: profile.user!.isActive }, afterData: { accountActive: active } } });
  });
  revalidatePath("/admin/players");
  revalidatePath(actor.role === UserRole.ADMIN ? `/admin/players/${id}` : `/coach/players/${id}`);
}

export async function deletePlayerAction(id: string) {
  const actor = await requireRole(UserRole.ADMIN, UserRole.COACH);
  if (!idSchema.safeParse(id).success) {
    return { message: "ID pemain tidak valid.", status: "error" as const };
  }
  const profile = await assertCanManagePlayer(id, actor.id, actor.role);
  if (!profile) {
    return { message: "Pemain tidak ditemukan atau Anda tidak memiliki kewenangan untuk menghapusnya.", status: "error" as const };
  }
  let deleted: { documentKeys: string[]; photoPublicId: string | null; legacyPhoto: boolean };
  try {
    deleted = await prisma.$transaction(async (tx) => {
      const current = await tx.player_profiles.findFirst({
        where: { id, ...(actor.role === UserRole.COACH ? { isActive: true, club: { isActive: true, assignments: { some: { endedAt: null, coach: { userId: actor.id } } } } } : {}) },
        select: { id: true, fullName: true, clubId: true, birthDate: true, userId: true, isActive: true, photoUrl: true, photoPublicId: true, user: { select: { isActive: true } } },
      });
      if (!current) throw new Error("PLAYER_NOT_AVAILABLE");
      if (actor.role === UserRole.COACH && !(await canCoachManagePlayer(tx, actor.id, current))) throw new Error("PLAYER_SCOPE_DENIED");
      const registrations = await tx.competition_players.findMany({
        where: { playerProfileId: id },
        select: { id: true, _count: { select: { matchPlayers: true } } },
      });
      if (registrations.some((registration) => registration._count.matchPlayers > 0)) throw new Error("PLAYER_HAS_MATCH_HISTORY");

      const documents = await tx.player_documents.findMany({
        where: { playerId: id },
        select: { id: true, storageKey: true },
      });

      if (current.userId) {
        const [otherUploads, otherInvitations, otherReviews, otherCoachChecks, coachProfile, news, media, approvals, adjustments] = await Promise.all([
          tx.player_documents.count({ where: { uploadedBy: current.userId, playerId: { not: id } } }),
          tx.player_invitations.count({ where: { createdBy: current.userId, playerId: { not: id } } }),
          tx.player_documents.count({ where: { reviewedBy: current.userId, playerId: { not: id } } }),
          tx.player_documents.count({ where: { coachCheckedBy: current.userId, playerId: { not: id } } }),
          tx.coach_profiles.count({ where: { userId: current.userId } }),
          tx.news.count({ where: { authorId: current.userId } }),
          tx.match_media.count({ where: { uploadedBy: current.userId } }),
          tx.matches.count({ where: { approvedBy: current.userId } }),
          tx.standing_adjustments.count({ where: { createdBy: current.userId } }),
        ]);
        if (otherUploads + otherInvitations + otherReviews + otherCoachChecks + coachProfile + news + media + approvals + adjustments > 0) {
          throw new Error("PLAYER_ACCOUNT_HAS_OTHER_DATA");
        }
      }

      await tx.player_documents.deleteMany({ where: { playerId: id } });
      await tx.player_invitations.deleteMany({ where: { playerId: id } });
      await tx.competition_players.deleteMany({ where: { playerProfileId: id } });
      await tx.player_profiles.delete({ where: { id } });
      if (current.userId) await tx.users.delete({ where: { id: current.userId } });
      await tx.audit_logs.create({
        data: {
          actorId: actor.id,
          action: "DELETE",
          entityType: "player",
          entityId: id,
          beforeData: { fullName: current.fullName, clubId: current.clubId, photoAttached: Boolean(current.photoUrl), documentCount: documents.length },
          afterData: { deleted: true },
        },
      });
      return {
        documentKeys: documents.map((document) => document.storageKey),
        photoPublicId: current.photoPublicId,
        legacyPhoto: Boolean(current.photoUrl && !current.photoPublicId),
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error && error.message === "PLAYER_NOT_AVAILABLE") {
      return { message: "Pemain sudah tidak tersedia. Muat ulang halaman untuk melihat data terbaru.", status: "error" as const };
    }
    if (error instanceof Error && error.message === "PLAYER_SCOPE_DENIED") {
      return { message: "Pemain berada di luar klub atau kategori usia yang menjadi kewenangan Coach.", status: "error" as const };
    }
    if (error instanceof Error && error.message === "PLAYER_HAS_MATCH_HISTORY") {
      return { message: "Pemain masih tercatat dalam susunan pemain atau kejadian pertandingan. Tidak ada data yang dihapus agar statistik resmi tetap utuh.", status: "error" as const };
    }
    if (error instanceof Error && error.message === "PLAYER_ACCOUNT_HAS_OTHER_DATA") {
      return { message: "Akun pemain masih digunakan oleh data lain. Tidak ada data yang dihapus; minta Admin memeriksa relasi akun terlebih dahulu.", status: "error" as const };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { message: "Data pemain berubah bersamaan. Muat ulang halaman lalu coba lagi.", status: "error" as const };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return { message: "Pemain masih memiliki relasi yang mencegah penghapusan. Tidak ada data yang dihapus.", status: "error" as const };
    }
    console.error("Player deletion failed.", error);
    return { message: "Pemain belum berhasil dihapus. Tidak ada data yang dihapus; coba lagi atau hubungi Admin.", status: "error" as const };
  }
  // Revalidating here would also re-render the active detail route after its record was deleted.
  if (!(await cleanupPlayerUploads(deleted.documentKeys, deleted.photoPublicId))) {
    return { message: "Profil dan data terkait berhasil dihapus, tetapi sebagian berkas privat/foto belum terhapus dari penyimpanan. Hubungi Admin untuk pembersihan ulang.", status: "warning" as const, removed: true };
  }
  if (deleted.legacyPhoto) {
    return { message: "Pemain berhasil dihapus. Foto lama tidak memiliki ID Cloudinary sehingga tidak dapat dihapus otomatis.", status: "warning" as const, removed: true };
  }
  return { message: "Pemain dan data pribadi terkait berhasil dihapus permanen.", removed: true };
}

export async function createPlayerAccountAction(id: string, _state: PlayerFormState, formData: FormData): Promise<PlayerFormState> {
  const actor = await requireRole(UserRole.ADMIN, UserRole.COACH);
  if (!idSchema.safeParse(id).success) return { ...emptyState, status: "error", message: "ID pemain tidak valid." };
  const parsed = playerAccountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "Periksa email dan password awal.", fieldErrors: parsed.error.flatten().fieldErrors };
  if (Buffer.byteLength(parsed.data.password, "utf8") > 72) return { ...emptyState, status: "error", message: "Password awal terlalu panjang." };
  const profile = await assertCanManagePlayer(id, actor.id, actor.role);
  if (!profile?.isActive) return { ...emptyState, status: "error", message: "Profil tidak ditemukan, tidak aktif, atau Anda tidak memiliki akses." };
  if (profile.userId) return { ...emptyState, status: "error", message: "Profil ini sudah memiliki akun." };
  const passwordHash = await hash(parsed.data.password, 12);
  try {
    await prisma.$transaction(async (tx) => {
      const current = await tx.player_profiles.findFirst({ where: { id, isActive: true, userId: null, ...(actor.role === UserRole.COACH ? { club: { isActive: true, assignments: { some: { endedAt: null, coach: { userId: actor.id } } } } } : {}) }, select: { id: true, fullName: true, clubId: true, birthDate: true } });
      if (!current) throw new Error("PLAYER_NOT_AVAILABLE");
      if (actor.role === UserRole.COACH && !(await canCoachManagePlayer(tx, actor.id, current))) throw new Error("PLAYER_NOT_AVAILABLE");
      const user = await tx.users.create({ data: { fullName: current.fullName, email: parsed.data.email, passwordHash, role: UserRole.PLAYER, isActive: true }, select: { id: true } });
      const linked = await tx.player_profiles.updateMany({ where: { id, userId: null, isActive: true }, data: { userId: user.id } });
      if (linked.count !== 1) throw new Error("PLAYER_NOT_AVAILABLE");
      await tx.player_invitations.updateMany({ where: { playerId: id, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.audit_logs.create({ data: { actorId: actor.id, action: "CREATE_ACCOUNT", entityType: "player", entityId: id, beforeData: Prisma.DbNull, afterData: { userId: user.id, email: parsed.data.email, role: UserRole.PLAYER } } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error && error.message === "PLAYER_NOT_AVAILABLE") return { ...emptyState, status: "error", message: "Profil tidak tersedia atau sudah memiliki akun." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { status: "error", message: "Email sudah digunakan.", fieldErrors: { email: ["Gunakan email yang berbeda."] } };
    return { ...emptyState, status: "error", message: "Akun Player belum berhasil dibuat." };
  }
  revalidatePath(actor.role === UserRole.ADMIN ? `/admin/players/${id}` : `/coach/players/${id}`);
  return { status: "idle", message: "Akun Player berhasil dibuat. Sampaikan email dan password secara pribadi.", fieldErrors: {} };
}

export async function resetPlayerPasswordAction(id: string, _state: PlayerFormState, formData: FormData): Promise<PlayerFormState> {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return { ...emptyState, status: "error", message: "ID pemain tidak valid." };
  const parsed = z.object({ password: z.string().min(12).max(72) }).safeParse({ password: formData.get("password") });
  if (!parsed.success || Buffer.byteLength(parsed.data.password, "utf8") > 72) return { ...emptyState, status: "error", message: "Password baru minimal 12 karakter dan maksimal 72 byte." };
  const profile = await prisma.player_profiles.findUnique({ where: { id }, select: { id: true, userId: true } });
  if (!profile?.userId) return { ...emptyState, status: "error", message: "Akun Player belum tersedia." };
  const passwordHash = await hash(parsed.data.password, 12);
  await prisma.$transaction(async (tx) => {
    await tx.users.update({ where: { id: profile.userId! }, data: { passwordHash } });
    await tx.audit_logs.create({ data: { actorId: admin.id, action: "RESET_PASSWORD", entityType: "player", entityId: id, beforeData: { passwordChanged: false }, afterData: { passwordChanged: true } } });
  });
  revalidatePath(`/admin/players/${id}`);
  return { status: "idle", message: "Password berhasil diubah. Sampaikan secara pribadi kepada Player.", fieldErrors: {} };
}

export async function acceptPlayerInvitationAction(_state: { error: string | null }, formData: FormData): Promise<{ error: string | null }> {
  const parsed = playerInvitationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Periksa email, token undangan, dan password." };
  if (Buffer.byteLength(parsed.data.password, "utf8") > 72) return { error: "Password terlalu panjang." };
  const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
  const passwordHash = await hash(parsed.data.password, 12);
  try {
    await prisma.$transaction(async (tx) => {
      const invitation = await tx.player_invitations.findUnique({ where: { tokenHash }, select: { id: true, playerId: true, expiresAt: true, acceptedAt: true, revokedAt: true, player: { select: { fullName: true, userId: true, isActive: true } } } });
      if (!invitation || invitation.acceptedAt || invitation.revokedAt || invitation.expiresAt <= new Date() || invitation.player.userId || !invitation.player.isActive) throw new Error("INVITATION_INVALID");
      const consumed = await tx.player_invitations.updateMany({ where: { id: invitation.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } }, data: { acceptedAt: new Date() } });
      if (consumed.count !== 1) throw new Error("INVITATION_INVALID");
      const user = await tx.users.create({ data: { fullName: invitation.player.fullName, email: parsed.data.email, passwordHash, role: UserRole.PLAYER, isActive: true }, select: { id: true } });
      const linked = await tx.player_profiles.updateMany({ where: { id: invitation.playerId, userId: null, isActive: true }, data: { userId: user.id } });
      if (linked.count !== 1) throw new Error("INVITATION_INVALID");
      await tx.audit_logs.create({ data: { actorId: null, action: "ACCEPT_INVITATION", entityType: "player", entityId: invitation.playerId, beforeData: { account: "unlinked" }, afterData: { account: "linked", role: UserRole.PLAYER } } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error && error.message === "INVITATION_INVALID") return { error: "Undangan tidak berlaku, sudah digunakan, atau telah kedaluwarsa." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { error: "Email tersebut sudah memiliki akun." };
    return { error: "Akun belum berhasil dibuat. Silakan periksa email atau coba lagi." };
  }
  redirect("/login?account=created");
}
