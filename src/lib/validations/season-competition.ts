import { z } from "zod";
import { CompetitionStatus, MatchSystem, SeasonStatus } from "@/generated/prisma/enums";
import { getSeasonNameForPeriod, isDateOnly } from "@/lib/competition-rules";

const dateOnly = z.string().refine(isDateOnly, "Masukkan tanggal yang valid.");
const optionalDateOnly = z.preprocess(
  (value) => value === "" || value === undefined ? null : value,
  z.union([dateOnly, z.null()]),
);

export const seasonSchema = z.object({
  name: z.string().trim().min(4, "Nama periode musim wajib diisi.").max(40),
  year: z.coerce.number().int().min(1900).max(9999),
  startDate: dateOnly,
  endDate: dateOnly,
  status: z.nativeEnum(SeasonStatus),
}).superRefine((value, context) => {
  if (value.startDate > value.endDate) {
    context.addIssue({ code: "custom", path: ["endDate"], message: "Tanggal selesai tidak boleh sebelum tanggal mulai." });
    return;
  }
  const expectedName = getSeasonNameForPeriod(value.startDate, value.endDate);
  if (value.year !== Number(value.startDate.slice(0, 4))) {
    context.addIssue({ code: "custom", path: ["year"], message: "Tahun musim harus sama dengan tahun tanggal mulai." });
  }
  if (expectedName && value.name !== expectedName) {
    context.addIssue({ code: "custom", path: ["name"], message: `Nama periode harus mengikuti tanggal, misalnya ${expectedName}.` });
  }
});

export const competitionSchema = z.object({
  name: z.string().trim().min(2, "Nama kompetisi wajib diisi.").max(120),
  seasonId: z.string().uuid("Pilih musim yang valid."),
  ageCategoryId: z.string().uuid("Pilih kategori usia yang valid."),
  description: z.preprocess((value) => typeof value === "string" && value.trim() === "" ? null : value, z.string().trim().max(2000).nullable()),
  matchSystem: z.nativeEnum(MatchSystem),
  status: z.nativeEnum(CompetitionStatus),
  registrationStartAt: optionalDateOnly,
  registrationEndAt: optionalDateOnly,
}).superRefine((value, context) => {
  if (value.registrationStartAt && value.registrationEndAt && value.registrationStartAt > value.registrationEndAt) {
    context.addIssue({ code: "custom", path: ["registrationEndAt"], message: "Akhir pendaftaran tidak boleh sebelum tanggal mulai." });
  }
});

export type SeasonFormState = {
  status: "idle" | "error";
  message: string | null;
  fieldErrors: Partial<Record<keyof z.input<typeof seasonSchema>, string[]>>;
};

export type CompetitionFormState = {
  status: "idle" | "error";
  message: string | null;
  fieldErrors: Partial<Record<keyof z.input<typeof competitionSchema>, string[]>>;
};
