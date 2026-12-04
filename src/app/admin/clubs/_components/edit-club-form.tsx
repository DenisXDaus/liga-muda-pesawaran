
"use client";

import { useActionState } from "react";
import Link from "next/link";
import { updateClubAction } from "../actions";
import type { UpdateClubFormState } from "@/lib/validations/club";

type EditClubFormProps = {
  club: {
    id: string;
    name: string;
    logoUrl: string | null;
    city: string | null;
    description: string | null;
    isActive: boolean;
  };
};

const initialState: UpdateClubFormState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};

const inputClass =
  "mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;

  return (
    <p className="mt-1.5 text-xs text-red-600">{errors[0]}</p>
  );
}

export default function EditClubForm({ club }: EditClubFormProps) {
  const updateAction = updateClubAction.bind(null, club.id);

  const [state, formAction, isPending] = useActionState(
    updateAction,
    initialState,
  );

  return (
    <form action={formAction} className="max-w-3xl space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="space-y-5">
          <div>
            <label htmlFor="name" className="text-sm font-semibold text-slate-700">
              Nama Klub
            </label>
            <input
              id="name"
              name="name"
              type="text"
              required
              maxLength={120}
              defaultValue={club.name}
              placeholder="Masukkan nama klub"
              className={inputClass}
              aria-invalid={!!state.fieldErrors.name?.length}
            />
            <FieldError errors={state.fieldErrors.name} />
          </div>

          <div>
            <label htmlFor="logoUrl" className="text-sm font-semibold text-slate-700">
              URL Logo
            </label>
            <input
              id="logoUrl"
              name="logoUrl"
              type="url"
              maxLength={2048}
              defaultValue={club.logoUrl ?? ""}
              placeholder="https://example.com/logo.png"
              className={inputClass}
              aria-invalid={!!state.fieldErrors.logoUrl?.length}
            />
            <FieldError errors={state.fieldErrors.logoUrl} />
          </div>

          <div>
            <label htmlFor="city" className="text-sm font-semibold text-slate-700">
              Kota / Kabupaten
            </label>
            <input
              id="city"
              name="city"
              type="text"
              maxLength={120}
              defaultValue={club.city ?? ""}
              placeholder="Contoh: Pesawaran"
              className={inputClass}
              aria-invalid={!!state.fieldErrors.city?.length}
            />
            <FieldError errors={state.fieldErrors.city} />
          </div>

          <div>
            <label htmlFor="description" className="text-sm font-semibold text-slate-700">
              Deskripsi
            </label>
            <textarea
              id="description"
              name="description"
              rows={4}
              maxLength={2000}
              defaultValue={club.description ?? ""}
              placeholder="Deskripsi singkat klub (opsional)"
              className={inputClass}
              aria-invalid={!!state.fieldErrors.description?.length}
            />
            <FieldError errors={state.fieldErrors.description} />
          </div>

          <div>
            <label htmlFor="isActive" className="text-sm font-semibold text-slate-700">
              Status Klub
            </label>
            <select
              id="isActive"
              name="isActive"
              defaultValue={String(club.isActive)}
              className={inputClass}
              aria-invalid={!!state.fieldErrors.isActive?.length}
            >
              <option value="true">Aktif</option>
              <option value="false">Nonaktif</option>
            </select>
            <FieldError errors={state.fieldErrors.isActive} />
            <p className="mt-1.5 text-xs text-slate-500">
              Klub nonaktif tidak dihapus dari database. Riwayat dan relasinya tetap tersimpan.
            </p>
          </div>
        </div>

        {state.message && (
          <div
            role="alert"
            className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {state.message}
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
          <Link
            href={`/admin/clubs/${club.id}`}
            className="rounded-lg border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Batal
          </Link>

          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </div>
      </div>
    </form>
  );
}
