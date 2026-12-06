import { z } from "zod";

const optionalText = (max: number) => z.preprocess(
  (value) => typeof value === "string" && value.trim() === "" ? null : value,
  z.string().trim().max(max).nullable(),
);

export const playerSchema = z.object({
  fullName: z.string().trim().min(1, "Nama pemain wajib diisi.").max(120),
  clubId: z.string().uuid("Pilih klub yang valid."),
  birthDate: z.string().date("Tanggal lahir tidak valid."),
  position: optionalText(60),
  nis: optionalText(30),
  nisn: optionalText(20),
  jerseyNumber: z.preprocess(
    (value) => value === "" || value === null ? null : value,
    z.coerce.number().int().min(1).max(99).nullable(),
  ),
  school: optionalText(160),
  address: optionalText(500),
  guardianName: optionalText(120),
  guardianPhone: optionalText(30),
});

export const createPlayerSchema = playerSchema.extend({
  email: z.preprocess(
    (value) => typeof value === "string" && value.trim() === "" ? null : value,
    z.string().trim().email("Email tidak valid.").max(254).transform((value) => value.toLowerCase()).nullable(),
  ),
  password: z.preprocess(
    (value) => typeof value === "string" && value.trim() === "" ? null : value,
    z.string().min(12, "Password awal minimal 12 karakter.").max(72).nullable(),
  ),
}).superRefine((value, context) => {
  if (Boolean(value.email) !== Boolean(value.password)) {
    const missingField = value.email ? "password" : "email";
    context.addIssue({
      code: "custom",
      path: [missingField],
      message: "Email dan password harus diisi bersama untuk membuat akun sekarang.",
    });
  }
});

export const playerSelfProfileSchema = z.object({
  fullName: z.string().trim().min(1, "Nama pemain wajib diisi.").max(120),
  birthDate: z.string().date("Tanggal lahir tidak valid."),
  nis: optionalText(30),
  nisn: optionalText(20),
  school: optionalText(160),
  address: optionalText(500),
  guardianName: optionalText(120),
  guardianPhone: optionalText(30),
}).strict();

export const playerInvitationSchema = z.object({
  token: z.string().min(32).max(256),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(12, "Password minimal 12 karakter.").max(72),
});

export const playerAccountSchema = z.object({
  email: z.string().trim().email("Email tidak valid.").max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(12, "Password awal minimal 12 karakter.").max(72),
});

export type PlayerInput = z.output<typeof playerSchema>;
export type CreatePlayerInput = z.output<typeof createPlayerSchema>;
export type PlayerDocumentFormField =
  | "document_DIPLOMA"
  | "document_REPORT_CARD"
  | "document_BIRTH_CERTIFICATE"
  | "document_FAMILY_CARD"
  | "document_NIS_SUPPORT";
export type PlayerFormState = {
  status: "idle" | "success" | "error";
  message: string | null;
  fieldErrors: Partial<Record<keyof PlayerInput | "email" | "password" | "photo" | PlayerDocumentFormField, string[]>>;
};

export type PlayerSelfProfileState = {
  status: "idle" | "success" | "error";
  message: string | null;
  fieldErrors: Partial<Record<keyof z.input<typeof playerSelfProfileSchema> | "photo", string[]>>;
};

