"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createPlayerAction, updatePlayerAction } from "../actions";
import PlayerDocuments from "@/components/admin/player-documents";
import type { PlayerFormState } from "@/lib/validations/player";

type ClubOption = { id: string; name: string };
type PlayerValues = { id: string; fullName: string; clubId: string; birthDate: Date; photoUrl: string | null; position: string | null; jerseyNumber: number | null; nis: string | null; nisn: string | null; school: string | null; address: string | null; guardianName: string | null; guardianPhone: string | null };
type PlayerDocument = { id: string; type: "DIPLOMA" | "REPORT_CARD" | "BIRTH_CERTIFICATE" | "FAMILY_CARD" | "NIS_SUPPORT"; contentType: string; sizeBytes: number; createdAt: Date; status: "PENDING" | "APPROVED" | "REJECTED"; reviewNote: string | null; reviewedAt: Date | null; coachCheckedAt: Date | null };
const initialState: PlayerFormState = { status: "idle", message: null, fieldErrors: {} };
const inputClass = "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10";

export default function PlayerForm({ clubs, player, documents = [], documentMode = "admin", basePath = "/admin/players" }: { clubs: ClubOption[]; player?: PlayerValues; documents?: PlayerDocument[]; documentMode?: "admin" | "coach" | "hidden"; basePath?: "/admin/players" | "/coach/players" }) {
  const action = player ? updatePlayerAction.bind(null, player.id) : createPlayerAction;
  const [state, formAction, pending] = useActionState(action, initialState);
  const err = state.fieldErrors;
  const dateValue = player ? new Date(player.birthDate).toISOString().slice(0, 10) : "";
  return (
    <>
    <form action={formAction} className="max-w-4xl space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field name="fullName" label="Nama lengkap" errors={err.fullName} required><input className={inputClass} defaultValue={player?.fullName} id="fullName" name="fullName" maxLength={120} required /></Field>
          <Field name="clubId" label="Klub" errors={err.clubId} required><select className={inputClass} defaultValue={player?.clubId ?? ""} id="clubId" name="clubId" required><option disabled value="">Pilih klub</option>{clubs.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}</select></Field>
          <Field name="birthDate" label="Tanggal lahir" errors={err.birthDate} required><input className={inputClass} defaultValue={dateValue} id="birthDate" name="birthDate" required type="date" /></Field>
          {!player && <Field name="email" label="Email akun Player (opsional)" errors={err.email}><input autoComplete="email" className={inputClass} id="email" maxLength={254} name="email" type="email" /></Field>}
          {!player && <Field name="password" label="Password awal (opsional)" errors={err.password}><input autoComplete="new-password" className={inputClass} id="password" minLength={12} maxLength={72} name="password" type="password" /><p className="mt-1 text-xs text-slate-500">Isi bersama email jika akun akan dibuat sekarang. Password minimal 12 karakter. Jika pemain belum memiliki email, akun bisa dibuat nanti dari halaman detail.</p></Field>}
          <Field name="photoUrl" label="URL foto" errors={err.photoUrl}><input className={inputClass} defaultValue={player?.photoUrl ?? ""} id="photoUrl" name="photoUrl" maxLength={2048} type="url" /><p className="mt-1 text-xs text-slate-500">Gunakan URL gambar yang dikelola melalui layanan penyimpanan yang tersedia.</p></Field>
          <Field name="position" label="Posisi" errors={err.position}><input className={inputClass} defaultValue={player?.position ?? ""} id="position" name="position" maxLength={60} placeholder="Contoh: Penjaga gawang" /></Field>
          <Field name="jerseyNumber" label="Nomor punggung" errors={err.jerseyNumber}><input className={inputClass} defaultValue={player?.jerseyNumber ?? ""} id="jerseyNumber" name="jerseyNumber" min={1} max={99} type="number" /></Field>
          <Field name="nis" label="NIS" errors={err.nis}><input autoComplete="off" className={inputClass} defaultValue={player?.nis ?? ""} id="nis" name="nis" maxLength={30} /></Field>
          <Field name="nisn" label="NISN" errors={err.nisn}><input autoComplete="off" className={inputClass} defaultValue={player?.nisn ?? ""} id="nisn" name="nisn" maxLength={20} /></Field>
          <Field name="school" label="Sekolah" errors={err.school}><input className={inputClass} defaultValue={player?.school ?? ""} id="school" name="school" maxLength={160} /></Field>
        </div>
      </section>
      {!player && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><h2 className="font-semibold text-slate-900">Dokumen pemain</h2><p className="mt-1 text-sm leading-6 text-slate-500">Simpan biodata terlebih dahulu. Setelah profil dibuat, Anda dapat mengunggah dan mengelola ijazah, rapor, akta, KK, dan dokumen NIS/NISN dari halaman detail pemain.</p><ul className="mt-4 flex flex-wrap gap-2">{["Ijazah", "Rapor", "Akta kelahiran", "Kartu Keluarga", "Pendukung NIS/NISN"].map((item) => <li className="rounded-full bg-slate-100 px-3 py-1.5 text-xs text-slate-600" key={item}>{item} · Belum diunggah</li>)}</ul></section>}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h2 className="text-base font-semibold text-slate-900">Informasi wali dan alamat</h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">Informasi ini hanya ditampilkan kepada Admin dan Coach yang memiliki penugasan klub.</p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field name="guardianName" label="Nama wali" errors={err.guardianName}><input className={inputClass} defaultValue={player?.guardianName ?? ""} id="guardianName" name="guardianName" maxLength={120} /></Field>
          <Field name="guardianPhone" label="Telepon wali" errors={err.guardianPhone}><input className={inputClass} defaultValue={player?.guardianPhone ?? ""} id="guardianPhone" name="guardianPhone" maxLength={30} type="tel" /></Field>
          <div className="sm:col-span-2"><Field name="address" label="Alamat rumah" errors={err.address}><textarea className={inputClass} defaultValue={player?.address ?? ""} id="address" name="address" maxLength={500} rows={3} /></Field></div>
        </div>
        {state.message && <p className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">{state.message}</p>}
        <div className="mt-7 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
          <Link className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700" href={player ? `${basePath}/${player.id}` : basePath}>Batal</Link>
          <button className="rounded-xl bg-[#123d2e] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60" disabled={pending} type="submit">{pending ? "Menyimpan..." : player ? "Simpan perubahan" : "Simpan pemain"}</button>
        </div>
      </section>
    </form>
    {player && documentMode !== "hidden" && <PlayerDocuments mode={documentMode} documents={documents} playerId={player.id} />}
    </>
  );
}

function Field({ name, label, errors, required, children }: { name: string; label: string; errors?: string[]; required?: boolean; children: React.ReactNode }) {
  const errorId = `${name}-error`;
  return <div><label className="block text-sm font-semibold text-slate-700" htmlFor={name}>{label}{required && <span aria-hidden="true"> *</span>}</label>{children}{errors?.[0] && <p className="mt-1 text-xs text-rose-700" id={errorId}>{errors[0]}</p>}</div>;
}

