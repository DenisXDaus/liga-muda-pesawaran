"use client";

import { useActionState } from "react";
import type { CoachFormState } from "@/lib/validations/coach";
import PasswordInput from "@/components/ui/password-input";
import { ValidationPopup } from "@/components/ui/validation-popup";

const initialState: CoachFormState = { status: "idle", message: null, fieldErrors: {} };

export default function CoachPasswordForm({ action }: { action: (state: CoachFormState, formData: FormData) => Promise<CoachFormState> }) {
  const [state, formAction, pending] = useActionState(action, initialState);
  return <>
    <form action={formAction} className="flex flex-col gap-3 sm:flex-row sm:items-end" noValidate><div className="flex-1"><label className="text-sm font-semibold text-slate-700" htmlFor="coach-reset-password">Password baru</label><PasswordInput autoComplete="new-password" className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm" id="coach-reset-password" maxLength={72} minLength={12} name="password" required /><p className="mt-1 text-xs text-slate-500">Minimal 12 karakter. Password tidak dicatat ke audit.</p></div><button className="min-h-11 rounded-xl bg-[#123d2e] px-4 text-sm font-semibold text-white disabled:opacity-60" disabled={pending} type="submit">{pending ? "Menyimpan..." : "Reset password"}</button>{state.message && <p className={`basis-full text-sm ${state.status === "error" ? "text-rose-700" : "text-emerald-800"}`} role={state.status === "error" ? "alert" : "status"}>{state.message}</p>}</form>
    <ValidationPopup fieldErrors={state.fieldErrors} message={state.status === "error" ? state.message : null} trigger={state} />
  </>;
}
