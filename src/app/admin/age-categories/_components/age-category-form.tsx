"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createAgeCategoryAction, updateAgeCategoryAction } from "../actions";
import type { AgeCategoryFormState } from "@/lib/validations/age-category";
import { ValidationPopup } from "@/components/ui/validation-popup";

type AgeCategoryValues = {
  id: string;
  name: string;
  code: string | null;
  minAge: number;
  maxAge: number;
};

const initialState: AgeCategoryFormState = { status: "idle", message: null, fieldErrors: {} };
const inputClass = "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10";

export default function AgeCategoryForm({ category }: { category?: AgeCategoryValues }) {
  const action = category ? updateAgeCategoryAction.bind(null, category.id) : createAgeCategoryAction;
  const [state, formAction, pending] = useActionState(action, initialState);
  const errors = state.fieldErrors;

  return (
    <>
    <form action={formAction} className="max-w-3xl" noValidate>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Nama kategori" name="name" error={errors.name} required>
            <input aria-invalid={Boolean(errors.name?.length)} aria-describedby={errors.name?.length ? "name-error" : undefined} className={inputClass} defaultValue={category?.name ?? ""} id="name" maxLength={80} name="name" required />
          </Field>
          <Field label="Kode kategori" name="code" error={errors.code} required>
            <input aria-invalid={Boolean(errors.code?.length)} aria-describedby={errors.code?.length ? "code-error" : undefined} autoCapitalize="characters" className={inputClass} defaultValue={category?.code ?? ""} id="code" maxLength={20} name="code" placeholder="Contoh: U12" required />
            <p className="mt-1 text-xs leading-5 text-slate-500">Kode disimpan dalam huruf kapital. Kode tidak menentukan rentang umur secara otomatis.</p>
          </Field>
          <Field label="Umur minimal" name="minAge" error={errors.minAge} required>
            <input aria-invalid={Boolean(errors.minAge?.length)} aria-describedby={errors.minAge?.length ? "minAge-error" : undefined} className={inputClass} defaultValue={category?.minAge ?? ""} id="minAge" min={0} name="minAge" required step={1} type="number" />
          </Field>
          <Field label="Umur maksimal" name="maxAge" error={errors.maxAge} required>
            <input aria-invalid={Boolean(errors.maxAge?.length)} aria-describedby={errors.maxAge?.length ? "maxAge-error" : undefined} className={inputClass} defaultValue={category?.maxAge ?? ""} id="maxAge" min={0} name="maxAge" required step={1} type="number" />
          </Field>
        </div>
        <p className="mt-5 rounded-xl border border-sky-100 bg-sky-50 p-3 text-xs leading-5 text-sky-900">
          Masukkan rentang umur resmi yang berlaku. Sistem tidak menetapkan batas umur dari kode kategori.
        </p>
        {state.message && <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">{state.message}</p>}
        <div className="mt-7 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
          <Link className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700" href="/admin/age-categories">Batal</Link>
          <button className="rounded-xl bg-[#123d2e] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60" disabled={pending} type="submit">{pending ? "Menyimpan..." : category ? "Simpan perubahan" : "Tambah kategori"}</button>
        </div>
      </section>
    </form>
    <ValidationPopup fieldErrors={errors} message={state.status === "error" ? state.message : null} trigger={state} />
    </>
  );
}

function Field({ label, name, error, required, children }: { label: string; name: string; error?: string[]; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-semibold text-slate-700" htmlFor={name}>{label}{required && <span aria-hidden="true"> *</span>}</label>
      {children}
      {error?.[0] && <p className="mt-1 text-xs text-rose-700" id={`${name}-error`} role="alert">{error[0]}</p>}
    </div>
  );
}
