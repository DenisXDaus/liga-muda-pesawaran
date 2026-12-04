"use server";

import { hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { AssignmentRole, UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { coachSchema, createCoachSchema, type CoachFormState } from "@/lib/validations/coach";
import { z } from "zod";

const emptyState: CoachFormState = { status: "idle", message: null, fieldErrors: {} };
const idSchema = z.string().uuid();

export async function createCoachAction(_state: CoachFormState, formData: FormData): Promise<CoachFormState> {
  const admin = await requireRole(UserRole.ADMIN);
  const parsed = createCoachSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "Periksa kembali data Coach.", fieldErrors: parsed.error.flatten().fieldErrors };
  if (Buffer.byteLength(parsed.data.password, "utf8") > 72) return { ...emptyState, status: "error", message: "Password awal terlalu panjang untuk diproses." };
  const passwordHash = await hash(parsed.data.password, 12);

  try {
    await prisma.$transaction(async (tx) => {
      const club = await tx.clubs.findFirst({ where: { id: parsed.data.clubId, isActive: true }, select: { id: true } });
      if (!club) throw new Error("CLUB_NOT_AVAILABLE");
      const user = await tx.users.create({ data: { fullName: parsed.data.fullName, email: parsed.data.email, passwordHash, role: UserRole.COACH, isActive: true }, select: { id: true } });
      const profile = await tx.coach_profiles.create({ data: { userId: user.id, phone: parsed.data.phone }, select: { id: true } });
      if (parsed.data.assignmentRole === AssignmentRole.HEAD_COACH) {
        const displaced = await tx.coach_assignments.findMany({ where: { clubId: club.id, role: AssignmentRole.HEAD_COACH, endedAt: null }, select: { id: true, coachId: true, clubId: true, role: true, startedAt: true } });
        await tx.coach_assignments.updateMany({ where: { clubId: club.id, role: AssignmentRole.HEAD_COACH, endedAt: null }, data: { endedAt: new Date() } });
        for (const assignment of displaced) {
          await tx.audit_logs.create({ data: { actorId: admin.id, action: "END_ASSIGNMENT", entityType: "coach_assignment", entityId: assignment.id, beforeData: assignment, afterData: { endedAt: new Date(), reason: "Digantikan Head Coach baru" } } });
        }
      }
      const assignment = await tx.coach_assignments.create({ data: { coachId: profile.id, clubId: club.id, role: parsed.data.assignmentRole }, select: { id: true, role: true, clubId: true } });
      await tx.audit_logs.create({ data: { actorId: admin.id, action: "CREATE", entityType: "coach", entityId: profile.id, beforeData: Prisma.DbNull, afterData: { coachId: profile.id, userId: user.id, clubId: assignment.clubId, assignmentRole: assignment.role } } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error && error.message === "CLUB_NOT_AVAILABLE") return { ...emptyState, status: "error", message: "Klub tidak tersedia atau sudah nonaktif." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { ...emptyState, status: "error", message: "Email sudah digunakan atau penugasan berbenturan dengan data lain." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { ...emptyState, status: "error", message: "Penugasan berubah bersamaan. Muat ulang halaman lalu coba lagi." };
    return { ...emptyState, status: "error", message: "Coach belum berhasil disimpan. Silakan coba lagi." };
  }
  revalidatePath("/admin/coaches");
  redirect("/admin/coaches?created=1");
}

export async function updateCoachAction(id: string, _state: CoachFormState, formData: FormData): Promise<CoachFormState> {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return { ...emptyState, status: "error", message: "ID Coach tidak valid." };
  const parsed = coachSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "Periksa kembali data Coach.", fieldErrors: parsed.error.flatten().fieldErrors };
  try {
    const exists = await prisma.$transaction(async (tx) => {
      const existing = await tx.coach_profiles.findUnique({ where: { id }, select: { id: true, user: { select: { id: true, fullName: true, email: true, isActive: true } }, phone: true, assignments: { where: { endedAt: null }, select: { id: true, clubId: true, role: true } } } });
      if (!existing) return false;
      if (!existing.user.isActive) throw new Error("COACH_INACTIVE");
      const club = await tx.clubs.findFirst({ where: { id: parsed.data.clubId, isActive: true }, select: { id: true } });
      if (!club) throw new Error("CLUB_NOT_AVAILABLE");
      const before = { fullName: existing.user.fullName, email: existing.user.email, phone: existing.phone, assignments: existing.assignments };
      await tx.users.update({ where: { id: existing.user.id }, data: { fullName: parsed.data.fullName, email: parsed.data.email } });
      await tx.coach_profiles.update({ where: { id }, data: { phone: parsed.data.phone } });
      const now = new Date();
      await tx.coach_assignments.updateMany({ where: { coachId: id, endedAt: null, NOT: { clubId: club.id, role: parsed.data.assignmentRole } }, data: { endedAt: now } });
      const same = await tx.coach_assignments.findFirst({ where: { coachId: id, clubId: club.id, endedAt: null } });
      if (parsed.data.assignmentRole === AssignmentRole.HEAD_COACH) {
        const displaced = await tx.coach_assignments.findMany({ where: { clubId: club.id, role: AssignmentRole.HEAD_COACH, endedAt: null, coachId: { not: id } }, select: { id: true, coachId: true, clubId: true, role: true, startedAt: true } });
        await tx.coach_assignments.updateMany({ where: { clubId: club.id, role: AssignmentRole.HEAD_COACH, endedAt: null, coachId: { not: id } }, data: { endedAt: now } });
        for (const assignment of displaced) {
          await tx.audit_logs.create({ data: { actorId: admin.id, action: "END_ASSIGNMENT", entityType: "coach_assignment", entityId: assignment.id, beforeData: assignment, afterData: { endedAt: now, reason: "Digantikan Head Coach baru" } } });
        }
      }
      if (same) await tx.coach_assignments.update({ where: { id: same.id }, data: { role: parsed.data.assignmentRole } });
      else await tx.coach_assignments.create({ data: { coachId: id, clubId: club.id, role: parsed.data.assignmentRole } });
      await tx.audit_logs.create({ data: { actorId: admin.id, action: "UPDATE", entityType: "coach", entityId: id, beforeData: before, afterData: { fullName: parsed.data.fullName, email: parsed.data.email, phone: parsed.data.phone, clubId: club.id, assignmentRole: parsed.data.assignmentRole } } });
      return true;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (!exists) return { ...emptyState, status: "error", message: "Coach tidak ditemukan." };
  } catch (error) {
    if (error instanceof Error && error.message === "CLUB_NOT_AVAILABLE") return { ...emptyState, status: "error", message: "Klub tidak tersedia atau sudah nonaktif." };
    if (error instanceof Error && error.message === "COACH_INACTIVE") return { ...emptyState, status: "error", message: "Akun Coach nonaktif. Aktifkan akun sebelum mengubah penugasan." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { ...emptyState, status: "error", message: "Email sudah digunakan atau penugasan berbenturan dengan data lain." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { ...emptyState, status: "error", message: "Penugasan berubah bersamaan. Muat ulang halaman lalu coba lagi." };
    return { ...emptyState, status: "error", message: "Perubahan Coach belum berhasil disimpan." };
  }
  revalidatePath("/admin/coaches");
  revalidatePath(`/admin/coaches/${id}`);
  redirect(`/admin/coaches/${id}?updated=1`);
}

export async function deactivateCoachAction(id: string) {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return;
  await prisma.$transaction(async (tx) => {
    const profile = await tx.coach_profiles.findUnique({ where: { id }, select: { id: true, userId: true, user: { select: { isActive: true } }, assignments: { where: { endedAt: null }, select: { clubId: true, role: true } } } });
    if (!profile || !profile.user.isActive) return;
    await tx.users.update({ where: { id: profile.userId }, data: { isActive: false } });
    await tx.coach_assignments.updateMany({ where: { coachId: id, endedAt: null }, data: { endedAt: new Date() } });
    await tx.audit_logs.create({ data: { actorId: admin.id, action: "DEACTIVATE", entityType: "coach", entityId: id, beforeData: { isActive: true, assignments: profile.assignments }, afterData: { isActive: false, activeAssignments: 0 } } });
  });
  revalidatePath("/admin/coaches");
  revalidatePath(`/admin/coaches/${id}`);
}

export async function deleteCoachAction(id: string) {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return;
  await prisma.$transaction(async (tx) => {
    const profile = await tx.coach_profiles.findUnique({ where: { id }, select: { id: true, userId: true, phone: true, user: { select: { id: true, fullName: true, email: true, isActive: true } } } });
    if (!profile) return;
    const [assignments, invitations, documents, reviewedDocuments, checkedDocuments, playerProfile, news, media, approvals, adjustments] = await Promise.all([
      tx.coach_assignments.count({ where: { coachId: id } }),
      tx.player_invitations.count({ where: { createdBy: profile.userId } }),
      tx.player_documents.count({ where: { uploadedBy: profile.userId } }),
      tx.player_documents.count({ where: { reviewedBy: profile.userId } }),
      tx.player_documents.count({ where: { coachCheckedBy: profile.userId } }),
      tx.player_profiles.count({ where: { userId: profile.userId } }),
      tx.news.count({ where: { authorId: profile.userId } }),
      tx.match_media.count({ where: { uploadedBy: profile.userId } }),
      tx.matches.count({ where: { approvedBy: profile.userId } }),
      tx.standing_adjustments.count({ where: { createdBy: profile.userId } }),
    ]);
    if (assignments + invitations + documents + reviewedDocuments + checkedDocuments + playerProfile + news + media + approvals + adjustments === 0) {
      await tx.coach_profiles.delete({ where: { id } });
      await tx.users.delete({ where: { id: profile.userId } });
      await tx.audit_logs.create({ data: { actorId: admin.id, action: "DELETE", entityType: "coach", entityId: id, beforeData: { fullName: profile.user.fullName, email: profile.user.email }, afterData: { deleted: true } } });
      return;
    }
    const now = new Date();
    await tx.users.update({ where: { id: profile.userId }, data: { isActive: false } });
    await tx.coach_assignments.updateMany({ where: { coachId: id, endedAt: null }, data: { endedAt: now } });
    await tx.audit_logs.create({ data: { actorId: admin.id, action: "ARCHIVE", entityType: "coach", entityId: id, beforeData: { isActive: profile.user.isActive }, afterData: { isActive: false, retainedHistory: true } } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath("/admin/coaches");
  revalidatePath(`/admin/coaches/${id}`);
}

export async function activateCoachAction(id: string) {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return;
  await prisma.$transaction(async (tx) => {
    const profile = await tx.coach_profiles.findUnique({ where: { id }, select: { id: true, userId: true, user: { select: { isActive: true } } } });
    if (!profile || profile.user.isActive) return;
    await tx.users.update({ where: { id: profile.userId }, data: { isActive: true } });
    await tx.audit_logs.create({ data: { actorId: admin.id, action: "ACTIVATE_ACCOUNT", entityType: "coach", entityId: id, beforeData: { isActive: false }, afterData: { isActive: true, assignmentsRestored: false } } });
  });
  revalidatePath("/admin/coaches");
  revalidatePath(`/admin/coaches/${id}`);
}

export async function resetCoachPasswordAction(id: string, _state: CoachFormState, formData: FormData): Promise<CoachFormState> {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return { ...emptyState, status: "error", message: "ID Coach tidak valid." };
  const parsed = z.object({ password: z.string().min(12).max(72) }).safeParse({ password: formData.get("password") });
  if (!parsed.success || Buffer.byteLength(parsed.data.password, "utf8") > 72) return { ...emptyState, status: "error", message: "Password minimal 12 karakter dan maksimal 72 byte." };
  const profile = await prisma.coach_profiles.findUnique({ where: { id }, select: { id: true, userId: true } });
  if (!profile) return { ...emptyState, status: "error", message: "Coach tidak ditemukan." };
  const passwordHash = await hash(parsed.data.password, 12);
  await prisma.$transaction(async (tx) => {
    await tx.users.update({ where: { id: profile.userId }, data: { passwordHash } });
    await tx.audit_logs.create({ data: { actorId: admin.id, action: "RESET_PASSWORD", entityType: "coach", entityId: id, beforeData: { passwordChanged: false }, afterData: { passwordChanged: true } } });
  });
  revalidatePath(`/admin/coaches/${id}`);
  return { ...emptyState, message: "Password Coach berhasil diubah. Sampaikan secara pribadi." };
}
