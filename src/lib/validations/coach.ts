import { z } from "zod";
import { AssignmentRole } from "@/generated/prisma/enums";

const optionalPhone = z.preprocess(
  (value) => typeof value === "string" && value.trim() === "" ? null : value,
  z.string().trim().max(30, "Nomor telepon maksimal 30 karakter.").nullable(),
);

export const coachSchema = z.object({
  fullName: z.string().trim().min(1, "Nama wajib diisi.").max(120),
  email: z.string().trim().email("Email tidak valid.").max(254).transform((value) => value.toLowerCase()),
  phone: optionalPhone,
  clubId: z.string().uuid("Pilih klub yang valid."),
  assignmentRole: z.nativeEnum(AssignmentRole),
  ageCategoryIds: z.array(z.string().uuid("Pilih kategori usia yang valid."))
    .min(1, "Pilih minimal satu kategori usia.")
    .refine((ids) => new Set(ids).size === ids.length, "Kategori usia tidak boleh dipilih lebih dari sekali."),
});

export const createCoachSchema = coachSchema.extend({
  password: z.string().min(12, "Password awal minimal 12 karakter.").max(72),
});

export type CoachInput = z.output<typeof coachSchema>;
export type CreateCoachInput = z.output<typeof createCoachSchema>;
export type CoachFormState = {
  status: "idle" | "error";
  message: string | null;
  fieldErrors: Partial<Record<keyof CreateCoachInput, string[]>>;
};

