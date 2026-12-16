"use server";

import { hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { UserRole } from "@/generated/prisma/enums";
import { requireAdmin } from "@/lib/admin-auth";
import { isPendingMatchMigrationError, PENDING_MATCH_MIGRATION_MESSAGE } from "@/lib/match-rules";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const idSchema = z.string().uuid();
const createSchema = z.object({
  fullName: z.string().trim().min(3).max(120),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(72),
});

export async function createRefereeAction(fullName: string, email: string, password: string) {
  const admin = await requireAdmin();
  const parsed = createSchema.safeParse({ fullName, email, password });
  if (!parsed.success) return { status: "error" as const, message: "Nama, email, atau password Wasit tidak valid." };
  if (Buffer.byteLength(parsed.data.password, "utf8") > 72) {
    return { status: "error" as const, message: "Password terlalu panjang." };
  }
  const passwordHash = await hash(parsed.data.password, 12);
  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.users.create({
        data: {
          fullName: parsed.data.fullName,
          email: parsed.data.email,
          passwordHash,
          role: UserRole.REFEREE,
          isActive: true,
        },
        select: { id: true, fullName: true, email: true },
      });
      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "CREATE",
          entityType: "referee",
          entityId: user.id,
          beforeData: Prisma.DbNull,
          afterData: { userId: user.id, fullName: user.fullName, email: user.email, role: UserRole.REFEREE, isActive: true },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (isPendingMatchMigrationError(error)) {
      return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { status: "error" as const, message: "Email Wasit sudah digunakan." };
    }
    throw error;
  }
  revalidatePath("/admin/referees");
  return { status: "success" as const, message: "Akun Wasit berhasil dibuat." };
}

export async function setRefereeActiveAction(refereeId: string, isActive: boolean) {
  const admin = await requireAdmin();
  if (!idSchema.safeParse(refereeId).success) return { status: "error" as const, message: "ID Wasit tidak valid." };
  try {
    await prisma.$transaction(async (tx) => {
      const referee = await tx.users.findFirst({
        where: { id: refereeId, role: UserRole.REFEREE },
        select: { id: true, isActive: true, fullName: true, email: true },
      });
      if (!referee) throw new Error("REFEREE_NOT_FOUND");
      if (referee.isActive === isActive) throw new Error("STATUS_UNCHANGED");
      await tx.users.update({ where: { id: refereeId }, data: { isActive } });
      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: isActive ? "ACTIVATE" : "DEACTIVATE",
          entityType: "referee",
          entityId: refereeId,
          beforeData: { isActive: referee.isActive },
          afterData: { isActive, fullName: referee.fullName, email: referee.email },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (isPendingMatchMigrationError(error)) {
      return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
    }
    if (error instanceof Error && error.message === "REFEREE_NOT_FOUND") {
      return { status: "error" as const, message: "Akun Wasit tidak ditemukan." };
    }
    if (error instanceof Error && error.message === "STATUS_UNCHANGED") {
      return { status: "success" as const, message: "Status akun Wasit tidak berubah." };
    }
    throw error;
  }
  revalidatePath("/admin/referees");
  return { status: "success" as const, message: isActive ? "Akun Wasit diaktifkan." : "Akun Wasit dinonaktifkan." };
}

export async function resetRefereePasswordAction(refereeId: string, password: string) {
  const admin = await requireAdmin();
  if (!idSchema.safeParse(refereeId).success) return { status: "error" as const, message: "ID Wasit tidak valid." };
  if (password.length < 12 || password.length > 72 || Buffer.byteLength(password, "utf8") > 72) {
    return { status: "error" as const, message: "Password baru minimal 12 karakter dan maksimal 72 byte." };
  }
  const passwordHash = await hash(password, 12);
  try {
    await prisma.$transaction(async (tx) => {
      const referee = await tx.users.findFirst({ where: { id: refereeId, role: UserRole.REFEREE }, select: { id: true } });
      if (!referee) throw new Error("REFEREE_NOT_FOUND");
      await tx.users.update({ where: { id: refereeId }, data: { passwordHash } });
      await tx.audit_logs.create({
        data: {
          actorId: admin.id,
          action: "RESET_PASSWORD",
          entityType: "referee",
          entityId: refereeId,
          beforeData: { passwordChanged: false },
          afterData: { passwordChanged: true },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (isPendingMatchMigrationError(error)) {
      return { status: "error" as const, message: PENDING_MATCH_MIGRATION_MESSAGE };
    }
    if (error instanceof Error && error.message === "REFEREE_NOT_FOUND") {
      return { status: "error" as const, message: "Akun Wasit tidak ditemukan." };
    }
    throw error;
  }
  revalidatePath("/admin/referees");
  return { status: "success" as const, message: "Password Wasit berhasil diubah." };
}
