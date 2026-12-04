"use server";

import { Prisma } from "@/generated/prisma/client";
import { UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const profileSchema = z.object({
  fullName: z.string().trim().min(1, "Nama wajib diisi.").max(120),
  email: z.string().trim().email("Email tidak valid.").max(254).transform((value) => value.toLowerCase()),
  phone: z.preprocess((value) => typeof value === "string" && value.trim() === "" ? null : value, z.string().trim().max(30).nullable()),
});

export type CoachProfileState = { message: string | null; error: boolean };

export async function updateOwnCoachProfileAction(_state: CoachProfileState, formData: FormData): Promise<CoachProfileState> {
  const coach = await requireRole(UserRole.COACH);
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: true, message: parsed.error.issues[0]?.message ?? "Periksa kembali data profil." };

  try {
    await prisma.$transaction(async (tx) => {
      const profile = await tx.coach_profiles.findUnique({ where: { userId: coach.id }, select: { id: true, phone: true, user: { select: { fullName: true, email: true } } } });
      if (!profile) throw new Error("COACH_PROFILE_MISSING");
      await tx.users.update({ where: { id: coach.id }, data: { fullName: parsed.data.fullName, email: parsed.data.email } });
      await tx.coach_profiles.update({ where: { id: profile.id }, data: { phone: parsed.data.phone } });
      await tx.audit_logs.create({
        data: {
          actorId: coach.id,
          action: "UPDATE_OWN_PROFILE",
          entityType: "coach",
          entityId: profile.id,
          beforeData: { fullName: profile.user.fullName, email: profile.user.email, phone: profile.phone },
          afterData: { fullName: parsed.data.fullName, email: parsed.data.email, phone: parsed.data.phone },
        },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { error: true, message: "Email tersebut sudah digunakan." };
    return { error: true, message: "Profil belum berhasil diperbarui." };
  }
  revalidatePath("/coach/profile");
  revalidatePath("/coach");
  return { error: false, message: "Profil berhasil diperbarui. Keluar lalu masuk kembali untuk memperbarui nama di header." };
}
