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

export async function setClubActiveAction(id: string, active: boolean) {
  const admin = await requireRole(UserRole.ADMIN);
  const parsedId = z.string().uuid().safeParse(id);
  if (!parsedId.success || typeof active !== "boolean") return;

  const changed = await prisma.$transaction(async (transaction) => {
    const before = await transaction.clubs.findUnique({
      where: { id: parsedId.data },
      select: { id: true, name: true, isActive: true },
    });
    if (!before || before.isActive === active) return Boolean(before);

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
    return true;
  });

  if (!changed) throw new Error("Club not found.");
  revalidatePath("/admin/clubs");
  revalidatePath(`/admin/clubs/${parsedId.data}`);
}

export async function deleteClubAction(id: string) {
  const admin = await requireRole(UserRole.ADMIN);
  const parsedId = z.string().uuid().safeParse(id);
  if (!parsedId.success) throw new Error("ID klub tidak valid.");
  await prisma.$transaction(async (tx) => {
    const club = await tx.clubs.findUnique({ where: { id: parsedId.data }, select: { id: true, name: true, logoUrl: true, city: true } });
    if (!club) throw new Error("Klub tidak ditemukan.");
    const [assignments, players, entries] = await Promise.all([
      tx.coach_assignments.count({ where: { clubId: club.id } }),
      tx.player_profiles.count({ where: { clubId: club.id } }),
      tx.competition_clubs.count({ where: { clubId: club.id } }),
    ]);
    if (assignments || players || entries) throw new Error("Klub memiliki relasi atau riwayat; gunakan arsip.");
    await tx.clubs.delete({ where: { id: club.id } });
    await tx.audit_logs.create({ data: { actorId: admin.id, action: "DELETE", entityType: "club", entityId: club.id, beforeData: club, afterData: { deleted: true } } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath("/admin/clubs");
  revalidatePath(`/admin/clubs/${parsedId.data}`);
}

export async function createClubAction(
  _previousState: CreateClubFormState,
  formData: FormData,
): Promise<CreateClubFormState> {
  const admin = await requireRole(UserRole.ADMIN);
  const parsed = createClubSchema.safeParse({
    name: formData.get("name"),
    logoUrl: formData.get("logoUrl"),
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

  try {
    await prisma.$transaction(async (transaction) => {
      const club = await transaction.clubs.create({
        data: {
          name: parsed.data.name,
          logoUrl: parsed.data.logoUrl,
          city: parsed.data.city,
          description: parsed.data.description,
        },
        select: {
          id: true,
          name: true,
          logoUrl: true,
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
            city: club.city,
            description: club.description,
            isActive: club.isActive,
          },
        },
      });
    });
  } catch (error) {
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

    return {
      status: "error",
      message: "Klub belum berhasil disimpan. Silakan coba lagi.",
      fieldErrors: {},
    };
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
    logoUrl: formData.get("logoUrl"),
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

  try {
    const updatedClub = await prisma.$transaction(async (transaction) => {
      const existingClub = await transaction.clubs.findUnique({
        where: { id: parsedId.data },
        select: {
          id: true,
          name: true,
          logoUrl: true,
          city: true,
          description: true,
          isActive: true,
        },
      });

      if (!existingClub) return null;

      const club = await transaction.clubs.update({
        where: { id: parsedId.data },
        data: {
          name: parsed.data.name,
          logoUrl: parsed.data.logoUrl,
          city: parsed.data.city,
          description: parsed.data.description,
          isActive: parsed.data.isActive,
        },
        select: {
          id: true,
          name: true,
          logoUrl: true,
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
            city: existingClub.city,
            description: existingClub.description,
            isActive: existingClub.isActive,
          },
          afterData: {
            id: club.id,
            name: club.name,
            logoUrl: club.logoUrl,
            city: club.city,
            description: club.description,
            isActive: club.isActive,
          },
        },
      });

      return club;
    });

    if (!updatedClub) {
      return {
        status: "error",
        message: "Klub tidak ditemukan.",
        fieldErrors: {},
      };
    }
  } catch (error) {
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

  revalidatePath("/admin/clubs");
  revalidatePath(`/admin/clubs/${parsedId.data}`);

  redirect(`/admin/clubs/${parsedId.data}?updated=1`);
}
