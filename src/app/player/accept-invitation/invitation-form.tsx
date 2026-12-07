"use client";

import { useActionState } from "react";
import { acceptPlayerInvitationAction } from "@/app/admin/players/actions";
import PasswordInput from "@/components/ui/password-input";
import { ValidationPopup } from "@/components/ui/validation-popup";

export default function InvitationForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(acceptPlayerInvitationAction, { error: null });
  return <>
    <form action={action} className="mt-6 space-y-5" noValidate><input name="token" type="hidden" value={token} /><div><label className="text-sm font-semibold text-slate-700" htmlFor="email">Email akun</label><input autoComplete="email" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" id="email" maxLength={254} name="email" required type="email" /></div><div><label className="text-sm font-semibold text-slate-700" htmlFor="password">Buat password</label><PasswordInput autoComplete="new-password" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10" id="password" minLength={12} maxLength={72} name="password" required /><p className="mt-1 text-xs text-slate-500">Minimal 12 karakter. Gunakan password yang tidak dipakai di akun lain.</p></div>{state.error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">{state.error}</p>}<button className="w-full rounded-xl bg-[#123d2e] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60" disabled={pending} type="submit">{pending ? "Mengaktifkan akun..." : "Buat akun Player"}</button></form>
    <ValidationPopup message={state.error} trigger={state} />
  </>;
}
