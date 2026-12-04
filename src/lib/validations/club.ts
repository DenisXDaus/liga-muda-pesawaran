
import { z } from "zod";

function normalizeOptionalText(value: unknown) {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

const optionalText = (maxLength: number) =>
  z.preprocess(
    normalizeOptionalText,
    z.string().max(maxLength).nullable(),
  );

const optionalHttpUrl = z.preprocess(
  normalizeOptionalText,
  z
    .string()
    .max(2048, "URL logo terlalu panjang.")
    .url("Masukkan URL yang valid.")
    .refine(
      (value) => /^https?:\/\//i.test(value),
      "URL logo harus menggunakan HTTP atau HTTPS.",
    )
    .nullable(),
);

const clubFields = {
  name: z
    .string()
    .trim()
    .min(1, "Nama klub wajib diisi.")
    .max(120, "Nama klub maksimal 120 karakter."),
  logoUrl: optionalHttpUrl,
  city: optionalText(120),
  description: optionalText(2000),
};

export const createClubSchema = z.object(clubFields);

export const updateClubSchema = z.object({
  ...clubFields,
  isActive: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export type CreateClubInput = z.output<typeof createClubSchema>;
export type UpdateClubInput = z.output<typeof updateClubSchema>;

export type ClubFormField = keyof CreateClubInput;
export type UpdateClubFormField = keyof UpdateClubInput;

export type CreateClubFormState = {
  status: "idle" | "error";
  message: string | null;
  fieldErrors: Partial<Record<ClubFormField, string[]>>;
};

export type UpdateClubFormState = {
  status: "idle" | "error";
  message: string | null;
  fieldErrors: Partial<Record<UpdateClubFormField, string[]>>;
};
