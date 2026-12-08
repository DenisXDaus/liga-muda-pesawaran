import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { PlayerDocumentStatus, PlayerDocumentType, UserRole } from "@/generated/prisma/enums";
import { canDeletePlayerDocuments, canReviewPlayerDocuments, canUploadPlayerDocuments, getPlayerDocumentForAccess } from "@/lib/dal/player-documents";
import { canCoachManagePlayer } from "@/lib/coach-age-categories";
import { prisma } from "@/lib/prisma";
import {
  createPrivatePlayerDocumentUrl,
  putPrivatePlayerDocument,
  removePrivatePlayerDocument,
} from "@/lib/player-document-storage";
import { PlayerUploadValidationError, validatePlayerDocumentFile } from "@/lib/player-upload-validation";
import { getPlayerDocumentSizeError, MAX_PLAYER_DOCUMENT_SIZE } from "@/lib/player-upload-limits";
import { z } from "zod";

const MAX_REQUEST_SIZE = MAX_PLAYER_DOCUMENT_SIZE + 64 * 1024;
const typeSchema = z.nativeEnum(PlayerDocumentType);
const reviewSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("COACH_CHECK") }).strict(),
  z.object({ action: z.literal("APPROVE"), note: z.string().trim().max(500).optional() }).strict(),
  z.object({ action: z.literal("REJECT"), note: z.string().trim().min(1, "Alasan penolakan wajib diisi.").max(500) }).strict(),
]);
type RouteContext = { params: Promise<{ playerId: string; type: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  if (!isSameOriginRequest(request)) return error("Permintaan tidak valid.", 403);
  const { playerId, type } = await params;
  let access: Awaited<ReturnType<typeof canUploadPlayerDocuments>>;
  try { access = await canUploadPlayerDocuments(playerId); } catch (reason) { return authErrorResponse(reason) ?? error("Akses tidak diizinkan.", 500); }
  if (!access || !typeSchema.safeParse(type).success) return error("Dokumen tidak ditemukan.", 404);

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_SIZE) {
    return error("Ukuran file maksimal 3 MB.", 413);
  }

  const contentType = request.headers.get("content-type");
  if (!contentType?.toLowerCase().startsWith("multipart/form-data;")) {
    return error("Format upload tidak valid.", 400);
  }

  let formData: FormData;
  try {
    const requestBody = await readRequestBodyWithinLimit(request, MAX_REQUEST_SIZE);
    if (!requestBody) return error("Ukuran file maksimal 3 MB.", 413);
    const boundedRequest = new Request(request.url, {
      method: "POST",
      headers: { "Content-Type": contentType },
      body: requestBody,
    });
    formData = await boundedRequest.formData();
  } catch {
    return error("File tidak dapat dibaca.", 400);
  }
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return error("Pilih file PDF, JPG, atau PNG dengan ukuran maksimal 3 MB.", 400);
  }
  const sizeError = getPlayerDocumentSizeError(file.size);
  if (sizeError) return error(sizeError, 400);
  const documentType = type as PlayerDocumentType;
  let validatedFile: Awaited<ReturnType<typeof validatePlayerDocumentFile>>;
  try { validatedFile = await validatePlayerDocumentFile(file, documentType); }
  catch (reason) {
    if (reason instanceof PlayerUploadValidationError) return error(reason.message, 400);
    return error("File tidak dapat dibaca.", 400);
  }
  const { body, contentType: expectedMime, extension } = validatedFile;
  const storageKey = `players/${playerId}/documents/${documentType}/${randomUUID()}${extension}`;
  const previouslyDeleted = await prisma.player_documents.findMany({
    where: { playerId, type: documentType, deletedAt: { not: null } },
    select: { storageKey: true },
  });
  try {
    await putPrivatePlayerDocument({ key: storageKey, body, contentType: expectedMime });
  } catch (reason) {
    const cleaned = await removeObjectWithRetry(storageKey);
    if (reason instanceof Error && reason.message === "DOCUMENT_ACCESS_REVOKED") {
      return error(
        cleaned ? "Dokumen tidak ditemukan." : "Akses ditutup, tetapi pembersihan file sementara tertunda. Silakan hubungi Admin.",
        cleaned ? 404 : 503,
      );
    }
    return error(
      cleaned
        ? "Penyimpanan dokumen belum tersedia. Silakan coba lagi."
        : "Upload gagal dan pembersihan file sementara belum terkonfirmasi. Silakan hubungi Admin.",
      503,
    );
  }

  let currentDocuments: { id: string; storageKey: string }[] = [];
  try {
    const document = await prisma.$transaction(async (tx) => {
      const stillAuthorized = await tx.player_profiles.findFirst({
        where: {
          id: playerId,
          ...(access.actor.role === UserRole.COACH
            ? { isActive: true, club: { isActive: true, assignments: { some: { endedAt: null, coach: { userId: access.actor.id } } } } }
            : access.actor.role === UserRole.PLAYER ? { isActive: true, userId: access.actor.id } : {}),
        },
        select: { id: true, clubId: true, birthDate: true },
      });
      if (!stillAuthorized) throw new Error("DOCUMENT_ACCESS_REVOKED");
      if (access.actor.role === UserRole.COACH && !(await canCoachManagePlayer(tx, access.actor.id, stillAuthorized))) {
        throw new Error("DOCUMENT_ACCESS_REVOKED");
      }
      currentDocuments = await tx.player_documents.findMany({
        where: { playerId, type: documentType, deletedAt: null },
        select: { id: true, storageKey: true },
      });
      const now = new Date();
      if (currentDocuments.length) {
        await tx.player_documents.updateMany({
          where: { id: { in: currentDocuments.map((item) => item.id) }, deletedAt: null },
          data: { deletedAt: now },
        });
      }
      const saved = await tx.player_documents.create({
        data: {
          playerId,
          type: documentType,
          storageKey,
          contentType: expectedMime,
          sizeBytes: body.byteLength,
          uploadedBy: access.actor.id,
          status: PlayerDocumentStatus.PENDING,
          reviewNote: null,
          reviewedAt: null,
          reviewedBy: null,
          coachCheckedAt: null,
          coachCheckedBy: null,
        },
        select: { id: true, type: true, contentType: true, sizeBytes: true, createdAt: true, status: true, reviewNote: true, reviewedAt: true, coachCheckedAt: true },
      });
      await tx.audit_logs.create({
        data: {
          actorId: access.actor.id,
          action: currentDocuments.length ? "REPLACE_DOCUMENT" : "UPLOAD_DOCUMENT",
          entityType: "player_document",
          entityId: saved.id,
          beforeData: currentDocuments.length ? { type: documentType, uploaded: true } : Prisma.DbNull,
          afterData: { type: saved.type, contentType: saved.contentType, sizeBytes: saved.sizeBytes, status: saved.status },
        },
      });
      return saved;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    const cleanupKeys = new Set([...currentDocuments.map(({ storageKey: key }) => key), ...previouslyDeleted.map(({ storageKey: key }) => key)]);
    for (const key of cleanupKeys) {
      try {
        await removePrivatePlayerDocument(key);
      } catch {
        // The old object remains private and is no longer addressable by the application.
      }
    }
    revalidatePlayerPaths(playerId);
    return NextResponse.json({ document }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    const cleaned = await removeObjectWithRetry(storageKey);
    return error(
      cleaned
        ? "Dokumen belum berhasil dicatat. File sebelumnya tetap dipertahankan."
        : "Dokumen belum berhasil dicatat dan pembersihan file sementara tertunda. Silakan hubungi Admin.",
      cleaned ? 500 : 503,
    );
  }
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { playerId, type } = await params;
  let document: Awaited<ReturnType<typeof getPlayerDocumentForAccess>>;
  try {
    document = await getPlayerDocumentForAccess(playerId, type);
  } catch (reason) {
    const authResponse = authErrorResponse(reason);
    if (authResponse) return authResponse;
    return error("Dokumen belum dapat dibuka.", 500);
  }
  if (!document) return error("Dokumen tidak ditemukan.", 404);

  try {
    const signedUrl = await createPrivatePlayerDocumentUrl(document.storageKey);
    return new Response(null, {
      status: 302,
      headers: {
        Location: signedUrl,
        "Cache-Control": "private, no-store, max-age=0",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return error("Dokumen belum dapat dibuka.", 503);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  if (!isSameOriginRequest(request)) return error("Permintaan tidak valid.", 403);
  const { playerId, type } = await params;
  if (!typeSchema.safeParse(type).success) return error("Dokumen tidak ditemukan.", 404);

  let access: Awaited<ReturnType<typeof canReviewPlayerDocuments>>;
  try { access = await canReviewPlayerDocuments(playerId); } catch (reason) { return authErrorResponse(reason) ?? error("Akses tidak diizinkan.", 500); }
  if (!access) return error("Dokumen tidak ditemukan.", 404);

  let body: unknown;
  try { body = await request.json(); } catch { return error("Permintaan tidak valid.", 400); }
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Data pemeriksaan tidak valid.", 400);
  if (parsed.data.action !== "COACH_CHECK" && access.actor.role !== UserRole.ADMIN) {
    return error("Keputusan verifikasi akhir hanya dapat dilakukan Admin.", 403);
  }
  if (parsed.data.action === "COACH_CHECK" && access.actor.role !== UserRole.COACH) {
    return error("Pemeriksaan Coach hanya tersedia untuk akun Coach.", 403);
  }

  const documentType = type as PlayerDocumentType;
  try {
    const updated = await prisma.$transaction(async (tx) => {
      if (access.actor.role === UserRole.COACH) {
        const stillAssigned = await tx.player_profiles.findFirst({
          where: { id: playerId, isActive: true, club: { isActive: true, assignments: { some: { endedAt: null, coach: { userId: access.actor.id } } } } },
          select: { id: true, clubId: true, birthDate: true },
        });
        if (!stillAssigned || !(await canCoachManagePlayer(tx, access.actor.id, stillAssigned))) return false;
      }
      const current = await tx.player_documents.findFirst({
        where: { playerId, type: documentType, deletedAt: null },
        select: { id: true, status: true, reviewNote: true, coachCheckedAt: true },
      });
      if (!current) return "missing" as const;

      if (parsed.data.action === "COACH_CHECK") {
        if (current.status !== PlayerDocumentStatus.PENDING) return "already-reviewed" as const;
        if (current.coachCheckedAt) return "already-checked" as const;
        const checked = await tx.player_documents.updateMany({
          where: { id: current.id, status: PlayerDocumentStatus.PENDING, coachCheckedAt: null },
          data: { coachCheckedAt: new Date(), coachCheckedBy: access.actor.id },
        });
        if (checked.count !== 1) return "already-checked" as const;
        await tx.audit_logs.create({
          data: {
            actorId: access.actor.id,
            action: "COACH_CHECK_DOCUMENT",
            entityType: "player_document",
            entityId: current.id,
            beforeData: { coachChecked: Boolean(current.coachCheckedAt) },
            afterData: { coachChecked: true },
          },
        });
        return "updated" as const;
      }

      if (current.status !== PlayerDocumentStatus.PENDING) return "already-reviewed" as const;
      const status = parsed.data.action === "APPROVE" ? PlayerDocumentStatus.APPROVED : PlayerDocumentStatus.REJECTED;
      const reviewNote = parsed.data.action === "REJECT" ? parsed.data.note : null;
      const reviewed = await tx.player_documents.updateMany({
        where: { id: current.id, status: PlayerDocumentStatus.PENDING },
        data: { status, reviewNote, reviewedAt: new Date(), reviewedBy: access.actor.id },
      });
      if (reviewed.count !== 1) return "already-reviewed" as const;
      await tx.audit_logs.create({
        data: {
          actorId: access.actor.id,
          action: parsed.data.action === "APPROVE" ? "APPROVE_DOCUMENT" : "REJECT_DOCUMENT",
          entityType: "player_document",
          entityId: current.id,
          beforeData: { status: current.status, reviewNote: current.reviewNote },
          afterData: { status, reviewNote },
        },
      });
      return "updated" as const;
    });
    if (updated === "missing") return error("Dokumen tidak ditemukan.", 404);
    if (updated === "already-reviewed") return error("Dokumen sudah diverifikasi. Unggah dokumen pengganti jika perlu pemeriksaan ulang.", 409);
    if (updated === "already-checked") return error("Dokumen sudah ditandai diperiksa Coach.", 409);
  } catch {
    return error("Pemeriksaan dokumen belum berhasil disimpan.", 500);
  }

  revalidatePlayerPaths(playerId);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request, { params }: RouteContext) {
  if (!isSameOriginRequest(request)) return error("Permintaan tidak valid.", 403);
  const { playerId, type } = await params;
  let access: Awaited<ReturnType<typeof canDeletePlayerDocuments>>;
  try { access = await canDeletePlayerDocuments(playerId); } catch (reason) { return authErrorResponse(reason) ?? error("Akses tidak diizinkan.", 500); }
  if (!access || !typeSchema.safeParse(type).success) return error("Dokumen tidak ditemukan.", 404);
  let document = await prisma.player_documents.findFirst({
    where: { playerId, type: type as PlayerDocumentType, deletedAt: null },
    select: { id: true, storageKey: true, type: true, contentType: true, sizeBytes: true },
  });
  if (document) {
    const activeDocument = document;
    try {
      const removed = await prisma.$transaction(async (tx) => {
      const removed = await tx.player_documents.updateMany({
        where: { id: activeDocument.id, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (removed.count !== 1) return false;
      await tx.audit_logs.create({
        data: {
          actorId: access.actor.id,
          action: "DELETE_DOCUMENT",
          entityType: "player_document",
          entityId: activeDocument.id,
          beforeData: { type: activeDocument.type, contentType: activeDocument.contentType, sizeBytes: activeDocument.sizeBytes },
          afterData: { type: activeDocument.type, uploaded: false },
        },
      });
      return true;
      });
      if (!removed) document = null;
    } catch {
      return error("Status penghapusan belum tersimpan. File tidak diubah.", 500);
    }
  }

  // If storage cleanup failed previously, a repeated Admin delete retries the private object removal.
  if (!document) {
    document = await prisma.player_documents.findFirst({
      where: { playerId, type: type as PlayerDocumentType, deletedAt: { not: null } },
      orderBy: { deletedAt: "desc" },
      select: { id: true, storageKey: true, type: true, contentType: true, sizeBytes: true },
    });
  }
  if (!document) return error("Dokumen tidak ditemukan.", 404);
  try {
    await removePrivatePlayerDocument(document.storageKey);
  } catch {
    revalidatePlayerPaths(playerId);
    return error("Dokumen sudah dikeluarkan dari akses aplikasi, tetapi pembersihan storage privat tertunda. Ulangi Hapus untuk mencoba lagi.", 503);
  }

  revalidatePlayerPaths(playerId);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

async function readRequestBodyWithinLimit(request: Request, maxBytes: number) {
  if (!request.body) return new Uint8Array();

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

async function removeObjectWithRetry(key: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await removePrivatePlayerDocument(key);
      return true;
    } catch {
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
    }
  }
  return false;
}

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function authErrorResponse(reason: unknown) {
  if (reason instanceof Error && reason.message === "Unauthorized") return error("Silakan login kembali.", 401);
  if (reason instanceof Error && reason.message === "Forbidden") return error("Akses tidak diizinkan.", 404);
  return null;
}

function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

function revalidatePlayerPaths(playerId: string) {
  revalidatePath(`/admin/players/${playerId}`);
  revalidatePath(`/admin/players/${playerId}/edit`);
  revalidatePath(`/coach/players/${playerId}`);
  revalidatePath(`/coach/players/${playerId}/edit`);
}
