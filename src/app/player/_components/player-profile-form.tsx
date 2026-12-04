"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useActionState } from "react";
import { updateOwnPlayerProfileAction } from "../actions";

type PlayerProfile = {
  fullName: string;
  birthDate: Date;
  photoUrl: string | null;
  nis: string | null;
  nisn: string | null;
  school: string | null;
  address: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
};

const initialState = { status: "idle" as const, message: null, fieldErrors: {} };
const inputClass = "mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10";

export default function PlayerProfileForm({ profile }: { profile: PlayerProfile }) {
  const [state, action, pending] = useActionState(updateOwnPlayerProfileAction, initialState);
  const errors = state.fieldErrors;

  return (
    <form action={action} className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Nama lengkap" name="fullName" errors={errors.fullName} required><input autoComplete="name" className={inputClass} defaultValue={profile.fullName} id="fullName" maxLength={120} name="fullName" required /></Field>
        <Field label="Tanggal lahir" name="birthDate" errors={errors.birthDate} required><input className={inputClass} defaultValue={profile.birthDate.toISOString().slice(0, 10)} id="birthDate" name="birthDate" required type="date" /></Field>
        <Field label="URL foto (opsional)" name="photoUrl" errors={errors.photoUrl}><input autoComplete="url" className={inputClass} defaultValue={profile.photoUrl ?? ""} id="photoUrl" maxLength={2048} name="photoUrl" placeholder="https://..." type="url" /></Field>
        <Field label="NIS" name="nis" errors={errors.nis}><input autoComplete="off" className={inputClass} defaultValue={profile.nis ?? ""} id="nis" maxLength={30} name="nis" /></Field>
        <Field label="NISN" name="nisn" errors={errors.nisn}><input autoComplete="off" className={inputClass} defaultValue={profile.nisn ?? ""} id="nisn" maxLength={20} name="nisn" /></Field>
        <Field label="Sekolah" name="school" errors={errors.school}><input autoComplete="organization" className={inputClass} defaultValue={profile.school ?? ""} id="school" maxLength={160} name="school" /></Field>
        <Field label="Nama orang tua/wali" name="guardianName" errors={errors.guardianName}><input autoComplete="name" className={inputClass} defaultValue={profile.guardianName ?? ""} id="guardianName" maxLength={120} name="guardianName" /></Field>
        <Field label="Telepon orang tua/wali" name="guardianPhone" errors={errors.guardianPhone}><input autoComplete="tel" className={inputClass} defaultValue={profile.guardianPhone ?? ""} id="guardianPhone" maxLength={30} name="guardianPhone" type="tel" /></Field>
        <Field label="Alamat" name="address" errors={errors.address}><textarea autoComplete="street-address" className={`${inputClass} min-h-24`} defaultValue={profile.address ?? ""} id="address" maxLength={500} name="address" rows={3} /></Field>
      </div>

      {state.message && <p className={`rounded-xl border px-4 py-3 text-sm ${state.status === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-rose-200 bg-rose-50 text-rose-800"}`} role={state.status === "error" ? "alert" : "status"}>{state.message}</p>}

      <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-5">
        <button className="min-h-11 rounded-xl bg-[#123d2e] px-5 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60" disabled={pending} type="submit">{pending ? "Menyimpan..." : "Simpan biodata"}</button>
        <Link className="min-h-11 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700" href="/player">Kembali</Link>
      </div>
    </form>
  );
}

function Field({ label, name, errors, required, children }: { label: string; name: string; errors?: string[]; required?: boolean; children: ReactNode }) {
  return <div><label className="text-sm font-semibold text-slate-700" htmlFor={name}>{label}{required ? " *" : ""}</label>{children}{errors?.map((error) => <p className="mt-1 text-xs text-rose-700" key={error}>{error}</p>)}</div>;
}
