"use client";

import { useActionState } from "react";
import Link from "next/link";
import { createClubAction } from "../actions";
import type { CreateClubFormState } from "@/lib/validations/club";

const initialState: CreateClubFormState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};

export default function ClubForm() {
  const [state, formAction, isPending] = useActionState(
    createClubAction,
    initialState,
  );

  return (
    <form action={formAction} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/2">
      <div className="space-y-6 p-5 sm:p-7">
        <div className="border-b border-slate-100 pb-4">
          <h3 className="text-base font-semibold text-slate-900">Informasi klub</h3>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Nama klub wajib diisi. Informasi lainnya dapat ditambahkan nanti.
          </p>
        </div>

        {state.message && (
          <p
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            role="alert"
          >
            {state.message}
          </p>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="club-name" className="mb-2 block text-sm font-medium text-slate-700">
              Nama klub <span className="text-rose-600" aria-hidden="true">*</span>
            </label>
            <input
              aria-describedby={state.fieldErrors.name ? "club-name-error" : undefined}
              aria-invalid={Boolean(state.fieldErrors.name)}
              autoComplete="organization"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:ring-4 focus:ring-emerald-700/10 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isPending}
              id="club-name"
              maxLength={120}
              name="name"
              placeholder="Contoh: Klub Sepak Bola Pesawaran"
              required
              type="text"
            />
            {state.fieldErrors.name?.[0] && (
              <p id="club-name-error" className="mt-2 text-xs text-rose-700">
                {state.fieldErrors.name[0]}
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="club-logo-url" className="mb-2 block text-sm font-medium text-slate-700">
              URL logo <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <input
              aria-describedby={state.fieldErrors.logoUrl ? "club-logo-url-error" : "club-logo-url-help"}
              aria-invalid={Boolean(state.fieldErrors.logoUrl)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:ring-4 focus:ring-emerald-700/10 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isPending}
              id="club-logo-url"
              maxLength={2048}
              name="logoUrl"
              placeholder="https://contoh.com/logo.png"
              type="url"
            />
            {state.fieldErrors.logoUrl?.[0] && (
              <p id="club-logo-url-error" className="mt-2 text-xs text-rose-700">
                {state.fieldErrors.logoUrl[0]}
              </p>
            )}
            {!state.fieldErrors.logoUrl && (
              <p id="club-logo-url-help" className="mt-2 text-xs text-slate-500">
                Gunakan tautan gambar berawalan HTTP atau HTTPS. Upload logo belum tersedia.
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="club-city" className="mb-2 block text-sm font-medium text-slate-700">
              Kota <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <input
              aria-describedby={state.fieldErrors.city ? "club-city-error" : undefined}
              aria-invalid={Boolean(state.fieldErrors.city)}
              autoComplete="address-level2"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:ring-4 focus:ring-emerald-700/10 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isPending}
              id="club-city"
              maxLength={120}
              name="city"
              placeholder="Nama kota"
              type="text"
            />
            {state.fieldErrors.city?.[0] && (
              <p id="club-city-error" className="mt-2 text-xs text-rose-700">
                {state.fieldErrors.city[0]}
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="club-description" className="mb-2 block text-sm font-medium text-slate-700">
              Deskripsi <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <textarea
              aria-describedby={state.fieldErrors.description ? "club-description-error" : undefined}
              aria-invalid={Boolean(state.fieldErrors.description)}
              className="min-h-32 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:ring-4 focus:ring-emerald-700/10 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isPending}
              id="club-description"
              maxLength={2000}
              name="description"
              placeholder="Informasi singkat tentang klub"
              rows={5}
            />
            {state.fieldErrors.description?.[0] && (
              <p id="club-description-error" className="mt-2 text-xs text-rose-700">
                {state.fieldErrors.description[0]}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
        <Link
          aria-disabled={isPending}
          className={`inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 ${isPending ? "pointer-events-none opacity-60" : ""}`}
          href="/admin/clubs"
        >
          Batal
        </Link>
        <button
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#123d2e] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0d3326] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-wait disabled:opacity-70"
          disabled={isPending}
          type="submit"
        >
          {isPending && (
            <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          )}
          <span aria-live="polite">{isPending ? "Menyimpan klub…" : "Simpan Klub"}</span>
        </button>
      </div>
    </form>
  );
}
