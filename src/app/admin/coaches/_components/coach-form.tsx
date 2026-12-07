"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { createCoachAction, updateCoachAction } from "../actions";
import { coachAgeCategoryCodes, type CoachAgeCategoryCode } from "@/lib/coach-age-category-rules";
import type { CoachFormState } from "@/lib/validations/coach";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import PasswordInput from "@/components/ui/password-input";
import { ValidationPopup } from "@/components/ui/validation-popup";

type ClubOption = { id: string; name: string };
type AgeCategoryOption = { id: string; name: string; minAge: number; maxAge: number; code: CoachAgeCategoryCode };
type CoachValues = { id: string; fullName: string; email: string; phone: string | null; assignmentRole: "HEAD_COACH" | "ASSISTANT_COACH"; clubId: string; ageCategoryIds: string[] };
const initialState: CoachFormState = { status: "idle", message: null, fieldErrors: {} };
const inputClass = "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10";

export default function CoachForm({ clubs, ageCategories, coach }: { clubs: ClubOption[]; ageCategories: AgeCategoryOption[]; coach?: CoachValues }) {
  const action = coach ? updateCoachAction.bind(null, coach.id) : createCoachAction;
  const [state, formAction, pending] = useActionState(action, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const approvedSubmissionRef = useRef(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const errors = state.fieldErrors;
  const missingAgeCategoryCodes = coachAgeCategoryCodes.filter((code) => !ageCategories.some((category) => category.code === code));
  return (
    <>
    <form action={formAction} className="max-w-3xl space-y-6" noValidate onSubmit={(event) => {
      if (approvedSubmissionRef.current) {
        approvedSubmissionRef.current = false;
        return;
      }
      const formData = new FormData(event.currentTarget);
      const role = formData.get("assignmentRole");
      const clubId = formData.get("clubId");
      const assignmentChanged = coach?.clubId && (coach.clubId !== clubId || coach.assignmentRole !== role);
      const message = assignmentChanged
        ? "Perubahan klub atau jabatan akan mengakhiri penugasan aktif sebelumnya dan menyimpan riwayatnya. Jika memilih Head Coach, Head Coach aktif saat ini di klub tersebut juga akan digantikan. Lanjutkan?"
        : role === "HEAD_COACH" && (!coach || !coach.clubId)
          ? "Jika klub sudah memiliki Head Coach aktif, penugasan lama akan diakhiri. Lanjutkan?"
          : null;
      if (message) {
        event.preventDefault();
        setConfirmation(message);
      }
    }} ref={formRef}>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Nama lengkap" name="fullName" error={errors.fullName} required><input className={inputClass} defaultValue={coach?.fullName} id="fullName" maxLength={120} name="fullName" required /></Field>
          <Field label="Email akun" name="email" error={errors.email} required><input autoComplete="email" className={inputClass} defaultValue={coach?.email} id="email" maxLength={254} name="email" required type="email" /></Field>
          <Field label="Nomor telepon" name="phone" error={errors.phone}><input className={inputClass} defaultValue={coach?.phone ?? ""} id="phone" maxLength={30} name="phone" type="tel" /></Field>
          {!coach && <Field label="Password awal" name="password" error={errors.password} required><PasswordInput autoComplete="new-password" className={inputClass} id="password" minLength={12} maxLength={72} name="password" required /><p className="mt-1 text-xs text-slate-500">Buat password awal minimal 12 karakter dan sampaikan langsung secara aman kepada Coach.</p></Field>}
          <Field label="Klub aktif" name="clubId" error={errors.clubId} required><select className={inputClass} defaultValue={coach?.clubId ?? ""} id="clubId" name="clubId" required><option disabled value="">Pilih klub</option>{clubs.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}</select></Field>
          <Field label="Jabatan" name="assignmentRole" error={errors.assignmentRole} required><select className={inputClass} defaultValue={coach?.assignmentRole ?? "ASSISTANT_COACH"} id="assignmentRole" name="assignmentRole"><option value="HEAD_COACH">Head Coach</option><option value="ASSISTANT_COACH">Assistant Coach</option></select></Field>
        </div>
        <fieldset className="mt-6 border-t border-slate-100 pt-5">
          <legend className="text-sm font-semibold text-slate-700">Kategori usia yang ditangani</legend>
          <p className="mt-1 text-xs leading-5 text-slate-500">Kategori berlaku untuk penugasan klub ini. Jika assignment lama belum memiliki kategori, pilih kategori di bawah dan simpan; mengubah kategori saja tidak mengganti atau mengakhiri riwayat penugasan.</p>
          {ageCategories.length ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {ageCategories.map((category) => (
                <label className="flex min-w-0 items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm hover:bg-slate-50" key={category.id}>
                  <input className="mt-0.5 size-4 accent-emerald-800" defaultChecked={coach?.ageCategoryIds.includes(category.id)} name="ageCategoryIds" type="checkbox" value={category.id} />
                  <span className="min-w-0"><span className="block font-semibold text-slate-800">{category.name} <span className="text-emerald-800">({category.code})</span></span><span className="mt-0.5 block text-xs text-slate-500">Rentang terkonfigurasi: {category.minAge}–{category.maxAge} tahun</span></span>
                </label>
              ))}
            </div>
          ) : null}
          {missingAgeCategoryCodes.length > 0 && <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">Kategori berikut belum tersedia atau datanya tidak valid di database: {missingAgeCategoryCodes.join(", ")}. Rentang umur tidak dibuat otomatis; lengkapi data kategori yang resmi sebelum menugaskannya.</p>}
          {errors.ageCategoryIds?.[0] && <p className="mt-2 text-xs text-rose-700" role="alert">{errors.ageCategoryIds[0]}</p>}
        </fieldset>
        {state.message && <p className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">{state.message}</p>}
        <div className="mt-7 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
          <Link className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700" href={coach ? `/admin/coaches/${coach.id}` : "/admin/coaches"}>Batal</Link>
          <button className="rounded-xl bg-[#123d2e] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60" disabled={pending || ageCategories.length === 0} type="submit">{pending ? "Menyimpan..." : coach ? "Simpan perubahan" : "Buat akun Coach"}</button>
        </div>
      </section>
    </form>
    <ValidationPopup fieldErrors={errors} message={state.status === "error" ? state.message : null} trigger={state} />
    <Dialog
      description={confirmation ?? undefined}
      onOpenChange={(open) => { if (!open) setConfirmation(null); }}
      open={confirmation !== null}
      title="Konfirmasi perubahan penugasan"
    >
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button onClick={() => setConfirmation(null)} variant="outline">Batal</Button>
        <Button
          disabled={pending}
          onClick={() => {
            approvedSubmissionRef.current = true;
            setConfirmation(null);
            formRef.current?.requestSubmit();
          }}
        >
          Ya, lanjutkan
        </Button>
      </div>
    </Dialog>
    </>
  );
}

function Field({ label, name, error, required, children }: { label: string; name: string; error?: string[]; required?: boolean; children: React.ReactNode }) {
  const errorId = `${name}-error`;
  return <div><label className="block text-sm font-semibold text-slate-700" htmlFor={name}>{label}{required && <span aria-hidden="true"> *</span>}</label>{children}{error?.[0] && <p className="mt-1 text-xs text-rose-700" id={errorId}>{error[0]}</p>}</div>;
}

