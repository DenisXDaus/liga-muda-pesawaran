"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createCoachAction, updateCoachAction } from "../actions";
import type { CoachFormState } from "@/lib/validations/coach";

type ClubOption = { id: string; name: string };
type CoachValues = { id: string; fullName: string; email: string; phone: string | null; assignmentRole: "HEAD_COACH" | "ASSISTANT_COACH"; clubId: string };
const initialState: CoachFormState = { status: "idle", message: null, fieldErrors: {} };
const inputClass = "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10";

export default function CoachForm({ clubs, coach }: { clubs: ClubOption[]; coach?: CoachValues }) {
  const action = coach ? updateCoachAction.bind(null, coach.id) : createCoachAction;
  const [state, formAction, pending] = useActionState(action, initialState);
  const errors = state.fieldErrors;
  return (
    <form action={formAction} className="max-w-3xl space-y-6" onSubmit={(event) => {
      const role = new FormData(event.currentTarget).get("assignmentRole");
      const message = coach
        ? "Menyimpan perubahan akan mengakhiri penugasan aktif lama selain penugasan yang dipilih. Jika memilih Head Coach, Head Coach aktif saat ini di klub tersebut juga akan digantikan. Lanjutkan?"
        : role === "HEAD_COACH"
          ? "Jika klub sudah memiliki Head Coach aktif, penugasan lama akan diakhiri. Lanjutkan?"
          : null;
      if (message && !window.confirm(message)) event.preventDefault();
    }}>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Nama lengkap" name="fullName" error={errors.fullName} required><input className={inputClass} defaultValue={coach?.fullName} id="fullName" maxLength={120} name="fullName" required /></Field>
          <Field label="Email akun" name="email" error={errors.email} required><input autoComplete="email" className={inputClass} defaultValue={coach?.email} id="email" maxLength={254} name="email" required type="email" /></Field>
          <Field label="Nomor telepon" name="phone" error={errors.phone}><input className={inputClass} defaultValue={coach?.phone ?? ""} id="phone" maxLength={30} name="phone" type="tel" /></Field>
          {!coach && <Field label="Password awal" name="password" error={errors.password} required><input autoComplete="new-password" className={inputClass} id="password" minLength={12} maxLength={72} name="password" required type="password" /><p className="mt-1 text-xs text-slate-500">Buat password awal minimal 12 karakter dan sampaikan langsung secara aman kepada Coach.</p></Field>}
          <Field label="Klub aktif" name="clubId" error={errors.clubId} required><select className={inputClass} defaultValue={coach?.clubId ?? ""} id="clubId" name="clubId" required><option disabled value="">Pilih klub</option>{clubs.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}</select></Field>
          <Field label="Jabatan" name="assignmentRole" error={errors.assignmentRole} required><select className={inputClass} defaultValue={coach?.assignmentRole ?? "ASSISTANT_COACH"} id="assignmentRole" name="assignmentRole"><option value="HEAD_COACH">Head Coach</option><option value="ASSISTANT_COACH">Assistant Coach</option></select></Field>
        </div>
        {state.message && <p className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">{state.message}</p>}
        <div className="mt-7 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
          <Link className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700" href={coach ? `/admin/coaches/${coach.id}` : "/admin/coaches"}>Batal</Link>
          <button className="rounded-xl bg-[#123d2e] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60" disabled={pending} type="submit">{pending ? "Menyimpan..." : coach ? "Simpan perubahan" : "Buat akun Coach"}</button>
        </div>
      </section>
    </form>
  );
}

function Field({ label, name, error, required, children }: { label: string; name: string; error?: string[]; required?: boolean; children: React.ReactNode }) {
  const errorId = `${name}-error`;
  return <div><label className="block text-sm font-semibold text-slate-700" htmlFor={name}>{label}{required && <span aria-hidden="true"> *</span>}</label>{children}{error?.[0] && <p className="mt-1 text-xs text-rose-700" id={errorId}>{error[0]}</p>}</div>;
}

