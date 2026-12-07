"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { createPlayerAction, removePlayerPhotoAction, updatePlayerAction } from "../actions";
import PlayerDocuments from "@/components/admin/player-documents";
import ConfirmActionButton from "@/components/admin/confirm-action-button";
import type { PlayerFormState } from "@/lib/validations/player";
import PasswordInput from "@/components/ui/password-input";
import { ValidationPopup } from "@/components/ui/validation-popup";

type ClubOption = { id: string; name: string };
type PlayerValues = { id: string; fullName: string; clubId: string; birthDate: Date; photoUrl: string | null; position: string | null; jerseyNumber: number | null; nis: string | null; nisn: string | null; school: string | null; address: string | null; guardianName: string | null; guardianPhone: string | null };
type PlayerDocument = { id: string; type: "DIPLOMA" | "REPORT_CARD" | "BIRTH_CERTIFICATE" | "FAMILY_CARD" | "NIS_SUPPORT"; contentType: string; sizeBytes: number; createdAt: Date; status: "PENDING" | "APPROVED" | "REJECTED"; reviewNote: string | null; reviewedAt: Date | null; coachCheckedAt: Date | null };
const documentOptions = [
  { type: "DIPLOMA", label: "Ijazah" },
  { type: "REPORT_CARD", label: "Rapor" },
  { type: "BIRTH_CERTIFICATE", label: "Akta kelahiran" },
  { type: "FAMILY_CARD", label: "Kartu Keluarga (KK)" },
  { type: "NIS_SUPPORT", label: "Dokumen pendukung NIS/NISN" },
] as const;
const initialState: PlayerFormState = { status: "idle", message: null, fieldErrors: {} };
const inputClass = "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10";

export default function PlayerForm({ clubs, player, documents = [], documentMode = "admin", basePath = "/admin/players", submissionId }: { clubs: ClubOption[]; player?: PlayerValues; documents?: PlayerDocument[]; documentMode?: "admin" | "coach" | "hidden"; basePath?: "/admin/players" | "/coach/players"; submissionId?: string }) {
  const action = player ? updatePlayerAction.bind(null, player.id) : createPlayerAction;
  const [state, formAction, pending] = useActionState(action, initialState);
  const [photoRemoved, setPhotoRemoved] = useState(false);
  const [documentFileSizes, setDocumentFileSizes] = useState<Record<string, number | null>>({});
  const photoInputRef = useRef<HTMLInputElement>(null);
  const err = state.fieldErrors;
  const dateValue = player ? new Date(player.birthDate).toISOString().slice(0, 10) : "";

  return (
    <>
    <form action={formAction} className="max-w-4xl space-y-6" noValidate onSubmit={() => setDocumentFileSizes({})}>
      {!player && submissionId && <input name="submissionId" type="hidden" value={submissionId} />}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field name="fullName" label="Nama lengkap" errors={err.fullName} required><input className={inputClass} defaultValue={player?.fullName} id="fullName" name="fullName" maxLength={120} required /></Field>
          <Field name="clubId" label="Klub" errors={err.clubId} required><select className={inputClass} defaultValue={player?.clubId ?? ""} id="clubId" name="clubId" required><option disabled value="">Pilih klub</option>{clubs.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}</select></Field>
          <Field name="birthDate" label="Tanggal lahir" errors={err.birthDate} required><input className={inputClass} defaultValue={dateValue} id="birthDate" name="birthDate" required type="date" /></Field>
          {!player && <Field name="email" label="Email akun Player (opsional)" errors={err.email}><input autoComplete="email" className={inputClass} id="email" maxLength={254} name="email" type="email" /></Field>}
          {!player && <Field name="password" label="Password awal (opsional)" errors={err.password}><PasswordInput autoComplete="new-password" className={inputClass} id="password" minLength={12} maxLength={72} name="password" /><p className="mt-1 text-xs text-slate-500">Isi bersama email jika akun akan dibuat sekarang. Password minimal 12 karakter. Jika pemain belum memiliki email, akun bisa dibuat nanti dari halaman detail.</p></Field>}
          <div className="sm:col-span-2">
            <Field name="photo" label={player ? "Ganti foto profil (opsional)" : "Foto profil (opsional)"} errors={err.photo}>
              <input accept="image/jpeg,image/png,image/webp" className={inputClass} id="photo" name="photo" ref={photoInputRef} type="file" />
              <p className="mt-1 text-xs text-slate-500">JPG, PNG, atau WebP, maksimal 5 MB. Foto lama tetap digunakan jika tidak memilih file.</p>
            </Field>
            {player?.photoUrl && !photoRemoved && <div className="mt-3 flex flex-wrap items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- Existing player photo is delivered by the configured photo provider. */}
              <img alt={`Foto profil ${player.fullName}`} className="h-16 w-16 rounded-xl object-cover" referrerPolicy="no-referrer" src={player.photoUrl} />
              <p className="text-sm text-slate-600">Foto profil saat ini</p>
              <ConfirmActionButton
                action={removePlayerPhotoAction.bind(null, player.id)}
                className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-60"
                confirmation="Hapus foto profil pemain? Tindakan ini tidak dapat dibatalkan."
                disabled={pending}
                successMessage="Foto profil pemain berhasil dihapus."
                onSuccess={(result) => {
                  if (result && "removed" in result && result.removed) {
                    setPhotoRemoved(true);
                    if (photoInputRef.current) photoInputRef.current.value = "";
                  }
                }}
              >
                Hapus foto
              </ConfirmActionButton>
            </div>}
          </div>
          <Field name="position" label="Posisi" errors={err.position}><input className={inputClass} defaultValue={player?.position ?? ""} id="position" name="position" maxLength={60} placeholder="Contoh: Penjaga gawang" /></Field>
          <Field name="jerseyNumber" label="Nomor punggung" errors={err.jerseyNumber}><input className={inputClass} defaultValue={player?.jerseyNumber ?? ""} id="jerseyNumber" name="jerseyNumber" min={1} max={99} type="number" /></Field>
          <Field name="nis" label="NIS" errors={err.nis}><input autoComplete="off" className={inputClass} defaultValue={player?.nis ?? ""} id="nis" name="nis" maxLength={30} /></Field>
          <Field name="nisn" label="NISN" errors={err.nisn}><input autoComplete="off" className={inputClass} defaultValue={player?.nisn ?? ""} id="nisn" name="nisn" maxLength={20} /></Field>
          <Field name="school" label="Sekolah" errors={err.school}><input className={inputClass} defaultValue={player?.school ?? ""} id="school" name="school" maxLength={160} /></Field>
        </div>
      </section>
      {!player && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h2 className="font-semibold text-slate-900">Dokumen pemain</h2>
        <p className="mt-1 text-sm leading-6 text-slate-500">Dokumen boleh dilengkapi sekarang atau ditambahkan nanti dari halaman detail. Setiap file maksimal 3 MiB (3.145.728 byte); PDF, JPG, atau PNG.</p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {documentOptions.map(({ type, label }) => {
            const name = `document_${type}` as const;
            const selectedSize = documentFileSizes[type];
            return <Field key={type} name={name} label={label} errors={err[name]}>
              <input
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                className={inputClass}
                id={name}
                name={name}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  setDocumentFileSizes((current) => ({ ...current, [type]: file?.size ?? null }));
                }}
                type="file"
              />
              {selectedSize !== undefined && selectedSize !== null && (
                <p className="mt-1 text-xs text-slate-500" aria-live="polite">
                  Ukuran file terpilih: {formatFileSize(selectedSize)}
                </p>
              )}
            </Field>;
          })}
        </div>
      </section>}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h2 className="text-base font-semibold text-slate-900">Informasi wali dan alamat</h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">Informasi ini hanya ditampilkan kepada Admin dan Coach yang memiliki penugasan klub.</p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field name="guardianName" label="Nama wali" errors={err.guardianName}><input className={inputClass} defaultValue={player?.guardianName ?? ""} id="guardianName" name="guardianName" maxLength={120} /></Field>
          <Field name="guardianPhone" label="Telepon wali" errors={err.guardianPhone}><input className={inputClass} defaultValue={player?.guardianPhone ?? ""} id="guardianPhone" name="guardianPhone" maxLength={30} type="tel" /></Field>
          <div className="sm:col-span-2"><Field name="address" label="Alamat rumah" errors={err.address}><textarea className={inputClass} defaultValue={player?.address ?? ""} id="address" name="address" maxLength={500} rows={3} /></Field></div>
        </div>
        {state.message && <p className={`mt-5 rounded-xl border p-3 text-sm ${state.status === "error" ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`} role={state.status === "error" ? "alert" : "status"}>{state.message}</p>}
        <div className="mt-7 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
          <Link className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700" href={player ? `${basePath}/${player.id}` : basePath}>Batal</Link>
          <button className="rounded-xl bg-[#123d2e] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60" disabled={pending} type="submit">{pending ? "Menyimpan..." : player ? "Simpan perubahan" : "Simpan pemain"}</button>
        </div>
      </section>
    </form>
    <ValidationPopup fieldErrors={state.fieldErrors} message={state.status === "error" ? state.message : null} trigger={state} />
    {player && documentMode !== "hidden" && <PlayerDocuments mode={documentMode} documents={documents} playerId={player.id} />}
    </>
  );
}

function Field({ name, label, errors, required, children }: { name: string; label: string; errors?: string[]; required?: boolean; children: React.ReactNode }) {
  const errorId = `${name}-error`;
  return <div><label className="block text-sm font-semibold text-slate-700" htmlFor={name}>{label}{required && <span aria-hidden="true"> *</span>}</label>{children}{errors?.[0] && <p className="mt-1 text-xs text-rose-700" id={errorId}>{errors[0]}</p>}</div>;
}

function formatFileSize(size: number) {
  const kiloBytes = (size / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 });
  return `${size.toLocaleString("id-ID")} byte (${kiloBytes} KB)`;
}

