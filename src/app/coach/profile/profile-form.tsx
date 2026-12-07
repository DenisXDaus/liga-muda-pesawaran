"use client";

import { useActionState } from "react";
import { updateOwnCoachProfileAction, type CoachProfileState } from "./actions";
import { ValidationPopup } from "@/components/ui/validation-popup";

const initialState: CoachProfileState = { message: null, error: false };

export default function CoachProfileForm({ profile }: { profile: { phone: string | null; user: { fullName: string; email: string } } }) {
  const [state, action, pending] = useActionState(updateOwnCoachProfileAction, initialState);
  const fieldClass = "mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10";
  return <>
    <form action={action} className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7" noValidate><div className="grid gap-5 sm:grid-cols-2"><div><label className="text-sm font-semibold text-slate-700" htmlFor="fullName">Nama lengkap</label><input autoComplete="name" className={fieldClass} defaultValue={profile.user.fullName} id="fullName" maxLength={120} name="fullName" required /></div><div><label className="text-sm font-semibold text-slate-700" htmlFor="email">Email</label><input autoComplete="email" className={fieldClass} defaultValue={profile.user.email} id="email" maxLength={254} name="email" required type="email" /></div><div className="sm:col-span-2"><label className="text-sm font-semibold text-slate-700" htmlFor="phone">Nomor telepon</label><input autoComplete="tel" className={fieldClass} defaultValue={profile.phone ?? ""} id="phone" maxLength={30} name="phone" type="tel" /></div></div>{state.message && <p className={`mt-5 rounded-xl border p-3 text-sm ${state.error ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`} role={state.error ? "alert" : "status"}>{state.message}</p>}<div className="mt-6 border-t border-slate-100 pt-5"><button className="min-h-11 w-full rounded-xl bg-[#123d2e] px-5 text-sm font-semibold text-white transition hover:bg-emerald-950 disabled:opacity-60 sm:w-auto" disabled={pending} type="submit">{pending ? "Menyimpan..." : "Simpan profil"}</button></div></form>
    <ValidationPopup message={state.error ? state.message : null} trigger={state} />
  </>;
}
