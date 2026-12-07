import { z } from "zod";

const ageValue = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    return trimmed ? Number(trimmed) : null;
  },
  z.number({ error: "Umur wajib diisi dengan angka." })
    .min(0, "Umur tidak boleh negatif.")
    .max(2_147_483_647, "Umur melebihi batas nilai yang didukung.")
    .refine(Number.isSafeInteger, "Umur harus berupa bilangan bulat."),
);

export const ageCategorySchema = z.object({
  name: z.string().trim().min(1, "Nama kategori wajib diisi.").max(80, "Nama kategori maksimal 80 karakter."),
  code: z.string().trim().min(1, "Kode kategori wajib diisi.").max(20, "Kode kategori maksimal 20 karakter.")
    .transform((value) => value.toUpperCase())
    .refine((value) => /^[A-Z][A-Z0-9]{0,19}$/.test(value), "Kode harus diawali huruf dan hanya berisi huruf atau angka."),
  minAge: ageValue,
  maxAge: ageValue,
}).superRefine(({ minAge, maxAge }, context) => {
  if (minAge > maxAge) {
    context.addIssue({
      code: "custom",
      path: ["maxAge"],
      message: "Umur maksimal tidak boleh lebih kecil dari umur minimal.",
    });
  }
});

export type AgeCategoryInput = z.output<typeof ageCategorySchema>;
export type AgeCategoryFormState = {
  status: "idle" | "error";
  message: string | null;
  fieldErrors: Partial<Record<keyof AgeCategoryInput, string[]>>;
};
