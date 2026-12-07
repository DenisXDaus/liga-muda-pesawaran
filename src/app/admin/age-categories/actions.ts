"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ageCategorySchema, type AgeCategoryFormState } from "@/lib/validations/age-category";

const emptyState: AgeCategoryFormState = { status: "idle", message: null, fieldErrors: {} };
const idSchema = z.string().uuid();

function getFormValues(formData: FormData) {
  return {
    name: formData.get("name"),
    code: formData.get("code"),
    minAge: formData.get("minAge"),
    maxAge: formData.get("maxAge"),
  };
}

function uniqueErrorMessage(error: Prisma.PrismaClientKnownRequestError) {
  const target = error.meta?.target;
  const targetText = Array.isArray(target) ? target.join(" ") : String(target ?? "");
  if (targetText.toLowerCase().includes("code")) return "Kode kategori sudah digunakan. Pilih kode yang berbeda.";
  if (targetText.toLowerCase().includes("name")) return "Nama kategori sudah digunakan. Gunakan nama yang berbeda.";
  return "Nama atau kode kategori sudah digunakan.";
}

function revalidateAgeCategoryPages() {
  revalidatePath("/admin/age-categories");
  revalidatePath("/admin/coaches");
  revalidatePath("/coach");
  revalidatePath("/coach/players");
  revalidatePath("/");
}

export async function createAgeCategoryAction(
  _previousState: AgeCategoryFormState,
  formData: FormData,
): Promise<AgeCategoryFormState> {
  const admin = await requireRole(UserRole.ADMIN);
  const parsed = ageCategorySchema.safeParse(getFormValues(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Periksa kembali nama, kode, dan rentang umur kategori.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const category = await tx.age_categories.create({
        data: { ...parsed.data },
        select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true },
      });
      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "CREATE",
          entityType: "age_category",
          entityId: category.id,
          beforeData: Prisma.DbNull,
          afterData: category,
        },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ...emptyState, status: "error", message: uniqueErrorMessage(error) };
    }
    throw error;
  }

  revalidateAgeCategoryPages();
  redirect("/admin/age-categories?created=1");
}

export async function updateAgeCategoryAction(
  id: string,
  _previousState: AgeCategoryFormState,
  formData: FormData,
): Promise<AgeCategoryFormState> {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) {
    return { ...emptyState, status: "error", message: "ID kategori tidak valid." };
  }
  const parsed = ageCategorySchema.safeParse(getFormValues(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Periksa kembali nama, kode, dan rentang umur kategori.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const before = await tx.age_categories.findUnique({
        where: { id },
        select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true },
      });
      if (!before) return false;
      const after = await tx.age_categories.update({
        where: { id },
        data: parsed.data,
        select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true },
      });
      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "UPDATE",
          entityType: "age_category",
          entityId: after.id,
          beforeData: before,
          afterData: after,
        },
      });
      return true;
    });
    if (!updated) return { ...emptyState, status: "error", message: "Kategori usia tidak ditemukan." };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ...emptyState, status: "error", message: uniqueErrorMessage(error) };
    }
    throw error;
  }

  revalidateAgeCategoryPages();
  redirect("/admin/age-categories?updated=1");
}

export async function setAgeCategoryStatusAction(id: string, isActive: boolean) {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success || typeof isActive !== "boolean") {
    return { message: "Data kategori tidak valid.", status: "error" as const };
  }

  const result = await prisma.$transaction(async (tx) => {
    const before = await tx.age_categories.findUnique({
      where: { id },
      select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true },
    });
    if (!before) return "missing" as const;
    if (before.isActive === isActive) return "unchanged" as const;

    const after = await tx.age_categories.update({
      where: { id },
      data: { isActive },
      select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true },
    });
    await tx.audit_logs.create({
      data: {
        actorId: admin.id,
        action: isActive ? "ACTIVATE" : "ARCHIVE",
        entityType: "age_category",
        entityId: after.id,
        beforeData: before,
        afterData: after,
      },
    });
    return "updated" as const;
  });

  if (result === "missing") return { message: "Kategori usia tidak ditemukan.", status: "error" as const };
  if (result === "unchanged") {
    return { message: `Kategori sudah ${isActive ? "aktif" : "nonaktif"}.`, status: "warning" as const };
  }
  revalidateAgeCategoryPages();
  return { message: `Kategori berhasil ${isActive ? "diaktifkan" : "dinonaktifkan"}.` };
}

export async function deleteAgeCategoryAction(id: string) {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) {
    return { message: "ID kategori tidak valid.", status: "error" as const };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const category = await tx.age_categories.findUnique({
        where: { id },
        select: { id: true, name: true, code: true, minAge: true, maxAge: true, isActive: true },
      });
      if (!category) return { deleted: false, message: "Kategori usia tidak ditemukan.", status: "error" as const };

      const [assignmentCount, competitionCount] = await Promise.all([
        tx.coach_assignment_age_categories.count({ where: { ageCategoryId: id } }),
        tx.competitions.count({ where: { ageCategoryId: id } }),
      ]);
      if (assignmentCount || competitionCount) {
        return {
          deleted: false,
          message: `Kategori masih digunakan pada ${assignmentCount} penugasan Coach dan ${competitionCount} kompetisi. Penghapusan ditolak; nonaktifkan kategori untuk mempertahankan relasi.`,
          status: "warning" as const,
        };
      }

      await tx.age_categories.delete({ where: { id } });
      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "DELETE",
          entityType: "age_category",
          entityId: id,
          beforeData: category,
          afterData: Prisma.DbNull,
        },
      });
      return { deleted: true as const, message: "Kategori usia berhasil dihapus.", status: undefined };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (result.deleted) revalidateAgeCategoryPages();
    return { message: result.message, status: result.status };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2003" || error.code === "P2014")
    ) {
      return {
        message: "Kategori masih memiliki relasi. Penghapusan ditolak; nonaktifkan kategori agar riwayat tetap tersimpan.",
        status: "warning" as const,
      };
    }
    throw error;
  }
}
