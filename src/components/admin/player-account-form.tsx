"use client";

import { useActionState } from "react";
import { createPlayerAccountAction, resetPlayerPasswordAction } from "@/app/admin/players/actions";
import type { PlayerFormState } from "@/lib/validations/player";
import PasswordInput from "@/components/ui/password-input";
import { ValidationPopup } from "@/components/ui/validation-popup";

const initialState: PlayerFormState = { status: "idle", message: null, fieldErrors: {} };

export default function PlayerAccountForm({ playerId, mode = "create" }: { playerId: string; mode?: "create" | "reset" }) {
  const action = mode === "create" ? createPlayerAccountAction.bind(null, playerId) : resetPlayerPasswordAction.bind(null, playerId);
  const [state, formAction, pending] = useActionState(action, initialState);
  return <>
  <form action={formAction} className="grid gap-4 sm:grid-cols-2" noValidate>
    {mode === "create" && <div><label className="text-sm font-semibold text-slate-700" htmlFor={`player-email-${playerId}`}>Email akun Player</label><input autoComplete="email" className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm" id={`player-email-${playerId}`} maxLength={254} name="email" required type="email" />{state.fieldErrors.email?.[0] && <p className="mt-1 text-xs text-rose-700">{state.fieldErrors.email[0]}</p>}</div>}
    <div><label className="text-sm font-semibold text-slate-700" htmlFor={`player-password-${playerId}`}>{mode === "create" ? "Password awal" : "Password baru"}</label><PasswordInput autoComplete="new-password" className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm" id={`player-password-${playerId}`} maxLength={72} minLength={12} name="password" required /><p className="mt-1 text-xs text-slate-500">Minimal 12 karakter. Password hanya disimpan sebagai hash.</p></div>
    {state.message && <p className={`sm:col-span-2 rounded-xl border px-4 py-3 text-sm ${state.status === "error" ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`} role={state.status === "error" ? "alert" : "status"}>{state.message}</p>}
    <div className="sm:col-span-2"><button className="min-h-11 rounded-xl bg-[#123d2e] px-4 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60" disabled={pending} type="submit">{pending ? "Menyimpan..." : mode === "create" ? "Buat akun Player" : "Atur password baru"}</button></div>
  </form>
  <ValidationPopup fieldErrors={state.fieldErrors} message={state.status === "error" ? state.message : null} trigger={state} />
  </>;
}
