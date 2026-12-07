"use server";

import { hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { AssignmentRole, UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAssignableAgeCategories } from "@/lib/coach-age-categories";
import { coachSchema, createCoachSchema, type CoachFormState } from "@/lib/validations/coach";
import { z } from "zod";

const emptyState: CoachFormState = { status: "idle", message: null, fieldErrors: {} };
const idSchema = z.string().uuid();

function coachFormValues(formData: FormData) {
  return {
    ...Object.fromEntries(formData),
    ageCategoryIds: formData.getAll("ageCategoryIds"),
  };
}

async function replaceAssignmentAgeCategories(
  tx: Prisma.TransactionClient,
  assignmentId: string,
  ageCategoryIds: string[],
) {
  const categories = await getAssignableAgeCategories(tx);
  const availableIds = new Set(categories.map((category) => category.id));
  const requestedIds = [...new Set(ageCategoryIds)];
  if (requestedIds.some((categoryId) => !availableIds.has(categoryId))) {
    throw new Error("AGE_CATEGORY_UNAVAILABLE");
  }

  await tx.coach_assignment_age_categories.deleteMany({ where: { assignmentId } });
  if (requestedIds.length) {
    await tx.coach_assignment_age_categories.createMany({
      data: requestedIds.map((ageCategoryId) => ({ assignmentId, ageCategoryId })),
    });
  }
  return requestedIds;
}

export async function createCoachAction(_state: CoachFormState, formData: FormData): Promise<CoachFormState> {
  const admin = await requireRole(UserRole.ADMIN);
  const parsed = createCoachSchema.safeParse(coachFormValues(formData));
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
      const savedAgeCategoryIds = await replaceAssignmentAgeCategories(tx, assignment.id, parsed.data.ageCategoryIds);
      await tx.audit_logs.create({ data: { actorId: admin.id, action: "CREATE", entityType: "coach", entityId: profile.id, beforeData: Prisma.DbNull, afterData: { coachId: profile.id, userId: user.id, clubId: assignment.clubId, assignmentRole: assignment.role, ageCategoryIds: savedAgeCategoryIds } } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error && error.message === "CLUB_NOT_AVAILABLE") return { ...emptyState, status: "error", message: "Klub tidak tersedia atau sudah nonaktif." };
    if (error instanceof Error && error.message === "AGE_CATEGORY_UNAVAILABLE") return { ...emptyState, status: "error", message: "Kategori usia yang dipilih tidak tersedia atau belum memiliki rentang umur yang valid." };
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
  const parsed = coachSchema.safeParse(coachFormValues(formData));
  if (!parsed.success) return { status: "error", message: "Periksa kembali data Coach.", fieldErrors: parsed.error.flatten().fieldErrors };
  try {
    const exists = await prisma.$transaction(async (tx) => {
      const existing = await tx.coach_profiles.findUnique({ where: { id }, select: { id: true, user: { select: { id: true, fullName: true, email: true, isActive: true } }, phone: true, assignments: { where: { endedAt: null }, select: { id: true, clubId: true, role: true, ageCategories: { select: { ageCategoryId: true } } } } } });
      if (!existing) return false;
      if (existing.assignments.length > 1) throw new Error("MULTIPLE_ACTIVE_ASSIGNMENTS");
      if (!existing.user.isActive) throw new Error("COACH_INACTIVE");
      const club = await tx.clubs.findFirst({ where: { id: parsed.data.clubId, isActive: true }, select: { id: true } });
      if (!club) throw new Error("CLUB_NOT_AVAILABLE");
      const before = { fullName: existing.user.fullName, email: existing.user.email, phone: existing.phone, assignments: existing.assignments };
      await tx.users.update({ where: { id: existing.user.id }, data: { fullName: parsed.data.fullName, email: parsed.data.email } });
      await tx.coach_profiles.update({ where: { id }, data: { phone: parsed.data.phone } });
      const now = new Date();
      await tx.coach_assignments.updateMany({ where: { coachId: id, endedAt: null, NOT: { clubId: club.id, role: parsed.data.assignmentRole } }, data: { endedAt: now } });
      const same = await tx.coach_assignments.findFirst({ where: { coachId: id, clubId: club.id, endedAt: null } });
      if (parsed.data.assignmentRole === AssignmentRole.HEAD_COACH && !same) {
        const displaced = await tx.coach_assignments.findMany({ where: { clubId: club.id, role: AssignmentRole.HEAD_COACH, endedAt: null, coachId: { not: id } }, select: { id: true, coachId: true, clubId: true, role: true, startedAt: true } });
        await tx.coach_assignments.updateMany({ where: { clubId: club.id, role: AssignmentRole.HEAD_COACH, endedAt: null, coachId: { not: id } }, data: { endedAt: now } });
        for (const assignment of displaced) {
          await tx.audit_logs.create({ data: { actorId: admin.id, action: "END_ASSIGNMENT", entityType: "coach_assignment", entityId: assignment.id, beforeData: assignment, afterData: { endedAt: now, reason: "Digantikan Head Coach baru" } } });
        }
      }
      const targetAssignment = same
        ? await tx.coach_assignments.update({ where: { id: same.id }, data: { role: parsed.data.assignmentRole }, select: { id: true } })
        : await tx.coach_assignments.create({ data: { coachId: id, clubId: club.id, role: parsed.data.assignmentRole }, select: { id: true } });
      const savedAgeCategoryIds = await replaceAssignmentAgeCategories(tx, targetAssignment.id, parsed.data.ageCategoryIds);
      await tx.audit_logs.create({ data: { actorId: admin.id, action: "UPDATE", entityType: "coach", entityId: id, beforeData: before, afterData: { fullName: parsed.data.fullName, email: parsed.data.email, phone: parsed.data.phone, clubId: club.id, assignmentRole: parsed.data.assignmentRole, ageCategoryIds: savedAgeCategoryIds } } });
      return true;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (!exists) return { ...emptyState, status: "error", message: "Coach tidak ditemukan." };
  } catch (error) {
    if (error instanceof Error && error.message === "CLUB_NOT_AVAILABLE") return { ...emptyState, status: "error", message: "Klub tidak tersedia atau sudah nonaktif." };
    if (error instanceof Error && error.message === "AGE_CATEGORY_UNAVAILABLE") return { ...emptyState, status: "error", message: "Kategori usia yang dipilih tidak tersedia atau belum memiliki rentang umur yang valid." };
    if (error instanceof Error && error.message === "COACH_INACTIVE") return { ...emptyState, status: "error", message: "Akun Coach nonaktif. Aktifkan akun sebelum mengubah penugasan." };
    if (error instanceof Error && error.message === "MULTIPLE_ACTIVE_ASSIGNMENTS") return { ...emptyState, status: "error", message: "Coach memiliki lebih dari satu penugasan aktif. Tidak ada perubahan yang disimpan; minta Admin meninjau penugasan agar riwayat tidak diubah otomatis." };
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
  if (!idSchema.safeParse(id).success) return { message: "ID Coach tidak valid.", status: "error" as const };
  const result = await prisma.$transaction(async (tx) => {
    const profile = await tx.coach_profiles.findUnique({ where: { id }, select: { id: true, userId: true, user: { select: { isActive: true } }, assignments: { where: { endedAt: null }, select: { clubId: true, role: true } } } });
    if (!profile) return "missing" as const;
    if (!profile.user.isActive) return "unchanged" as const;
    await tx.users.update({ where: { id: profile.userId }, data: { isActive: false } });
    await tx.coach_assignments.updateMany({ where: { coachId: id, endedAt: null }, data: { endedAt: new Date() } });
    await tx.audit_logs.create({ data: { actorId: admin.id, action: "DEACTIVATE", entityType: "coach", entityId: id, beforeData: { isActive: true, assignments: profile.assignments }, afterData: { isActive: false, activeAssignments: 0 } } });
    return "updated" as const;
  });
  if (result === "missing") return { message: "Coach tidak ditemukan.", status: "error" as const };
  if (result === "unchanged") return { message: "Akun Coach sudah nonaktif.", status: "warning" as const };
  revalidatePath("/admin/coaches");
  revalidatePath(`/admin/coaches/${id}`);
  return { message: "Akun Coach dinonaktifkan dan penugasan aktif diakhiri; riwayat tetap tersimpan." };
}

export async function deleteCoachAction(id: string) {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return { message: "ID Coach tidak valid.", status: "error" as const };
  let result: boolean;
  try {
    result = await prisma.$transaction(async (tx) => {
      const profile = await tx.coach_profiles.findUnique({
        where: { id },
        select: { id: true, userId: true, user: { select: { fullName: true, email: true } } },
      });
      if (!profile) return false;
      await tx.coach_profiles.delete({ where: { id } });
      await tx.users.delete({ where: { id: profile.userId } });
      await tx.audit_logs.create({ data: { actorId: admin.id, action: "DELETE", entityType: "coach", entityId: id, beforeData: { fullName: profile.user.fullName, email: profile.user.email }, afterData: { deleted: true } } });
      return true;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return { message: "Database belum mengizinkan penghapusan Coach. Pastikan migration pemutusan atribusi Coach sudah diterapkan; tidak ada perubahan yang disimpan.", status: "error" as const };
    }
    throw error;
  }
  if (!result) return { message: "Coach tidak ditemukan.", status: "error" as const };
  return {
    message: "Coach dan penugasan terkait berhasil dihapus. Data Pemain, Klub, dokumen, dan konten yang dibuat tetap disimpan; atribusi akun Coach dilepas.",
    removed: true,
  };
}

export async function activateCoachAction(id: string) {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return { message: "ID Coach tidak valid.", status: "error" as const };
  const result = await prisma.$transaction(async (tx) => {
    const profile = await tx.coach_profiles.findUnique({ where: { id }, select: { id: true, userId: true, user: { select: { isActive: true } } } });
    if (!profile) return "missing" as const;
    if (profile.user.isActive) return "unchanged" as const;
    await tx.users.update({ where: { id: profile.userId }, data: { isActive: true } });
    await tx.audit_logs.create({ data: { actorId: admin.id, action: "ACTIVATE_ACCOUNT", entityType: "coach", entityId: id, beforeData: { isActive: false }, afterData: { isActive: true, assignmentsRestored: false } } });
    return "updated" as const;
  });
  if (result === "missing") return { message: "Coach tidak ditemukan.", status: "error" as const };
  if (result === "unchanged") return { message: "Akun Coach sudah aktif.", status: "warning" as const };
  revalidatePath("/admin/coaches");
  revalidatePath(`/admin/coaches/${id}`);
  return { message: "Akun Coach diaktifkan. Penugasan lama tidak dipulihkan otomatis." };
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
