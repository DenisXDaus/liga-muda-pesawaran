"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createSeasonAction, updateSeasonAction } from "@/app/admin/competitions/actions";
import type { SeasonFormState } from "@/lib/validations/season-competition";
import { ValidationPopup } from "@/components/ui/validation-popup";
import { SeasonStatus } from "@/generated/prisma/enums";

type SeasonValues = { id: string; name: string; year: number; startDate: Date; endDate: Date; status: SeasonStatus };
const initialState: SeasonFormState = { status: "idle", message: null, fieldErrors: {} };
const inputClass = "mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10";

export default function SeasonForm({ season }: { season?: SeasonValues }) {
  const action = season ? updateSeasonAction.bind(null, season.id) : createSeasonAction;
  const [state, formAction, pending] = useActionState(action, initialState);
  const errors = state.fieldErrors;
  return (
    <>
      <form action={formAction} className="max-w-3xl" noValidate>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Nama periode" name="name" error={errors.name} required>
              <input aria-invalid={Boolean(errors.name?.length)} className={inputClass} defaultValue={season?.name ?? ""} id="name" maxLength={40} name="name" placeholder="Contoh: 2026/2027" required />
            </Field>
            <Field label="Tahun mulai" name="year" error={errors.year} required>
              <input aria-invalid={Boolean(errors.year?.length)} className={inputClass} defaultValue={season?.year ?? ""} id="year" max={9999} min={1900} name="year" required step={1} type="number" />
            </Field>
            <Field label="Tanggal mulai musim" name="startDate" error={errors.startDate} required>
              <input aria-invalid={Boolean(errors.startDate?.length)} className={inputClass} defaultValue={season?.startDate.toISOString().slice(0, 10) ?? ""} id="startDate" name="startDate" required type="date" />
            </Field>
            <Field label="Tanggal selesai musim" name="endDate" error={errors.endDate} required>
              <input aria-invalid={Boolean(errors.endDate?.length)} className={inputClass} defaultValue={season?.endDate.toISOString().slice(0, 10) ?? ""} id="endDate" name="endDate" required type="date" />
            </Field>
            <Field label="Status musim" name="status" error={errors.status} required>
              <select className={inputClass} defaultValue={season?.status ?? SeasonStatus.PLANNED} id="status" name="status">
                <option value={SeasonStatus.PLANNED}>Direncanakan</option>
                <option value={SeasonStatus.ACTIVE}>Aktif</option>
                <option value={SeasonStatus.COMPLETED}>Selesai</option>
                <option value={SeasonStatus.CANCELLED}>Dibatalkan</option>
              </select>
            </Field>
          </div>
          <p className="mt-5 rounded-xl border border-sky-100 bg-sky-50 p-3 text-xs leading-5 text-sky-900">
            Nama periode mengikuti tanggal, misalnya “2026” untuk satu tahun kalender atau “2026/2027” untuk periode lintas tahun. Tahun mulai harus sama dengan tahun tanggal mulai.
          </p>
          {state.message && <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">{state.message}</p>}
          <div className="mt-7 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
            <Link className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700" href={season ? `/admin/seasons/${season.id}` : "/admin/seasons"}>Batal</Link>
            <button className="rounded-xl bg-[#123d2e] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60" disabled={pending} type="submit">{pending ? "Menyimpan..." : season ? "Simpan perubahan" : "Tambah musim"}</button>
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
