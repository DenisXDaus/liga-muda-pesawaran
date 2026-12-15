"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createCompetitionAction, updateCompetitionAction } from "@/app/admin/competitions/actions";
import type { CompetitionFormState } from "@/lib/validations/season-competition";
import { ValidationPopup } from "@/components/ui/validation-popup";
import { CompetitionStatus, MatchSystem } from "@/generated/prisma/enums";
import type { getCompetitionFormOptions } from "@/lib/dal/season-competitions";
import { isAssignableAgeCategory } from "@/lib/coach-age-category-rules";

type Options = Awaited<ReturnType<typeof getCompetitionFormOptions>>;
type CompetitionValues = NonNullable<Options["current"]> & {
  id: string;
  name: string;
  description: string | null;
  status: CompetitionStatus;
  matchSystem: MatchSystem;
  registrationStartAt: Date | null;
  registrationEndAt: Date | null;
};
const initialState: CompetitionFormState = { status: "idle", message: null, fieldErrors: {} };
const inputClass = "mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10";

function dateValue(value: Date | null | undefined) {
  return value?.toISOString().slice(0, 10) ?? "";
}

export default function CompetitionForm({ options, competition, defaultSeasonId }: { options: Options; competition?: CompetitionValues; defaultSeasonId?: string }) {
  const action = competition ? updateCompetitionAction.bind(null, competition.id) : createCompetitionAction;
  const [state, formAction, pending] = useActionState(action, initialState);
  const errors = state.fieldErrors;
  const categoryIsUnassignable = Boolean(competition && !isAssignableAgeCategory(competition.ageCategory));

  return (
    <>
      <form action={formAction} className="max-w-4xl" noValidate>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Nama kompetisi" name="name" error={errors.name} required>
              <input aria-invalid={Boolean(errors.name?.length)} className={inputClass} defaultValue={competition?.name ?? ""} id="name" maxLength={120} name="name" required />
            </Field>
            <Field label="Musim" name="seasonId" error={errors.seasonId} required>
              <select aria-invalid={Boolean(errors.seasonId?.length)} className={inputClass} defaultValue={competition?.seasonId ?? defaultSeasonId ?? ""} id="seasonId" name="seasonId" required>
                <option disabled value="">Pilih musim</option>
                {options.seasons.map((season) => <option key={season.id} value={season.id}>{season.name} · {season.year} ({season.status === "ACTIVE" ? "Aktif" : season.status === "PLANNED" ? "Direncanakan" : "Riwayat"})</option>)}
              </select>
            </Field>
            <Field label="Kategori usia" name="ageCategoryId" error={errors.ageCategoryId} required>
              <select aria-invalid={Boolean(errors.ageCategoryId?.length)} className={inputClass} defaultValue={competition?.ageCategoryId ?? ""} id="ageCategoryId" name="ageCategoryId" required>
                <option disabled value="">Pilih kategori aktif dan valid</option>
                {options.categories.map((category) => <option key={category.id} value={category.id}>{category.name} · {category.minAge}–{category.maxAge} tahun{category.isActive ? "" : " (historis/nonaktif)"}</option>)}
              </select>
            </Field>
            <Field label="Sistem pertandingan" name="matchSystem" error={errors.matchSystem} required>
              <select className={inputClass} defaultValue={competition?.matchSystem ?? MatchSystem.DOUBLE_ROUND_ROBIN} id="matchSystem" name="matchSystem">
                <option value={MatchSystem.DOUBLE_ROUND_ROBIN}>Kandang dan tandang (double round robin)</option>
              </select>
            </Field>
            <Field label="Status kompetisi" name="status" error={errors.status} required>
              <select className={inputClass} defaultValue={competition?.status ?? CompetitionStatus.DRAFT} id="status" name="status">
                <option value={CompetitionStatus.DRAFT}>Draf</option>
                <option value={CompetitionStatus.REGISTRATION}>Pendaftaran</option>
                <option value={CompetitionStatus.ACTIVE}>Aktif</option>
                <option value={CompetitionStatus.COMPLETED}>Selesai</option>
                <option value={CompetitionStatus.CANCELLED}>Dibatalkan</option>
              </select>
            </Field>
            <Field label="Mulai pendaftaran (opsional)" name="registrationStartAt" error={errors.registrationStartAt}>
              <input aria-invalid={Boolean(errors.registrationStartAt?.length)} className={inputClass} defaultValue={dateValue(competition?.registrationStartAt)} id="registrationStartAt" name="registrationStartAt" type="date" />
            </Field>
            <Field label="Akhir pendaftaran (opsional)" name="registrationEndAt" error={errors.registrationEndAt}>
              <input aria-invalid={Boolean(errors.registrationEndAt?.length)} className={inputClass} defaultValue={dateValue(competition?.registrationEndAt)} id="registrationEndAt" name="registrationEndAt" type="date" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Deskripsi (opsional)" name="description" error={errors.description}>
                <textarea className={`${inputClass} min-h-28 resize-y`} defaultValue={competition?.description ?? ""} id="description" maxLength={2000} name="description" placeholder="Informasi singkat mengenai kompetisi" />
              </Field>
            </div>
            {(!options.seasons.length || !options.categories.length) && <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900" role="status">{!options.seasons.length ? "Belum ada musim yang direncanakan atau aktif. Buat musim terlebih dahulu." : "Belum ada kategori usia aktif dan valid. Periksa Manajemen Kategori Usia sebelum membuat kompetisi."}</p>}
          </div>
          {categoryIsUnassignable && <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900" role="status">Kategori saat ini nonaktif atau tidak valid. Relasi historis dipertahankan, tetapi tidak dapat dipakai untuk membuka pendaftaran atau mengaktifkan kompetisi.</p>}
          <p className="mt-5 rounded-xl border border-sky-100 bg-sky-50 p-3 text-xs leading-5 text-sky-900">Tanggal pendaftaran memakai kalender Indonesia (WIB). Sistem jadwal, persetujuan hasil, dan klasemen lengkap belum dikelola di halaman ini.</p>
          {state.message && <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">{state.message}</p>}
          <div className="mt-7 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
            <Link className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700" href={competition ? `/admin/competitions/${competition.id}` : "/admin/competitions"}>Batal</Link>
            <button className="rounded-xl bg-[#123d2e] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60" disabled={pending} type="submit">{pending ? "Menyimpan..." : competition ? "Simpan perubahan" : "Tambah kompetisi"}</button>
          </div>
        </section>
      </form>
      <ValidationPopup fieldErrors={errors} message={state.status === "error" ? state.message : null} trigger={state} />
    </>
  );
}

function Field({ label, name, error, required, children }: { label: string; name: string; error?: string[]; required?: boolean; children: React.ReactNode }) {
  return <div><label className="block text-sm font-semibold text-slate-700" htmlFor={name}>{label}{required && <span aria-hidden="true"> *</span>}</label>{children}{error?.[0] && <p className="mt-1 text-xs text-rose-700" role="alert">{error[0]}</p>}</div>;
}
