"use server";

import { revalidatePath } from "next/cache";
import { UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { playerSelfProfileSchema, type PlayerSelfProfileState } from "@/lib/validations/player";

const emptyState: PlayerSelfProfileState = { status: "idle", message: null, fieldErrors: {} };

export async function updateOwnPlayerProfileAction(
  _state: PlayerSelfProfileState,
  formData: FormData,
): Promise<PlayerSelfProfileState> {
  const playerUser = await requireRole(UserRole.PLAYER);
  const parsed = playerSelfProfileSchema.safeParse({
    fullName: formData.get("fullName"),
    birthDate: formData.get("birthDate"),
    photoUrl: formData.get("photoUrl"),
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

  const current = await prisma.player_profiles.findFirst({
    where: { userId: playerUser.id, isActive: true },
    select: { id: true, fullName: true, birthDate: true, photoUrl: true, nis: true, nisn: true, school: true, address: true, guardianName: true, guardianPhone: true },
  });
  if (!current) return { ...emptyState, status: "error", message: "Profil Player tidak ditemukan atau sedang diarsipkan." };

  const input = parsed.data;
  const changedFields = (Object.keys(input) as (keyof typeof input)[]).filter((field) => {
    if (field === "birthDate") return current.birthDate.toISOString().slice(0, 10) !== input.birthDate;
    return current[field] !== input[field];
  });

  try {
    await prisma.$transaction(async (tx) => {
      await tx.player_profiles.update({
        where: { id: current.id, userId: playerUser.id, isActive: true },
        data: { ...input, birthDate: new Date(`${input.birthDate}T00:00:00.000Z`) },
      });
      await tx.users.update({ where: { id: playerUser.id }, data: { fullName: input.fullName } });
      if (changedFields.length) {
        await tx.audit_logs.create({
          data: {
            actorId: playerUser.id,
            action: "UPDATE_SELF_BIODATA",
            entityType: "player",
            entityId: current.id,
            beforeData: { changedFields },
            afterData: { changedFields },
          },
        });
      }
    });
  } catch {
    return { ...emptyState, status: "error", message: "Biodata belum berhasil disimpan. Silakan coba lagi." };
  }

  revalidatePath("/player");
  revalidatePath("/player/profile/edit");
  return { status: "success", message: "Biodata berhasil diperbarui.", fieldErrors: {} };
}
