import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import PlayerPortalShell from "@/components/player/player-portal-shell";
import { getPlayerPortalProfile } from "@/app/player/_components/player-portal-data";

export default function PlayerProfilePage() {
  return <Suspense fallback={<div className="min-h-80 animate-pulse rounded-3xl bg-slate-200" />}><ProfileContent /></Suspense>;
}

async function ProfileContent() {
  await connection();
  const player = await getPlayerPortalProfile();
  return <PlayerPortalShell name={player.fullName} email={player.accountEmail} clubName={player.club.name}>
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-semibold tracking-[0.12em] text-emerald-800">PROFIL PRIBADI</p><h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">Profil Saya</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Periksa biodata yang digunakan untuk administrasi liga. Informasi ini hanya dapat dilihat oleh kamu dan petugas berwenang.</p></div>
        <Link className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#123d2e] px-4 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800 focus-visible:ring-offset-2" href="/player/profile/edit">Edit biodata</Link>
      </header>
      <section aria-labelledby="identity-heading" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <SectionTitle id="identity-heading" title="Identitas pemain" detail="Informasi dasar pemain" />
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Info label="Nama lengkap" value={player.fullName} />
          <Info label="Tanggal lahir" value={formatDate(player.birthDate)} />
          <Info label="Klub" value={player.club.name} />
          <Info label="NIS" value={player.nis} />
          <Info label="NISN" value={player.nisn} />
        </div>
      </section>
      <section aria-labelledby="education-heading" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <SectionTitle id="education-heading" title="Pendidikan dan alamat" detail="Data sekolah dan domisili" />
        <div className="mt-5 grid gap-3 sm:grid-cols-2"><Info label="Sekolah" value={player.school} /><Info label="Alamat" value={player.address} /></div>
      </section>
      <section aria-labelledby="guardian-heading" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <SectionTitle id="guardian-heading" title="Orang tua atau wali" detail="Kontak pendamping pemain" />
        <div className="mt-5 grid gap-3 sm:grid-cols-2"><Info label="Nama orang tua/wali" value={player.guardianName} /><Info label="Telepon orang tua/wali" value={player.guardianPhone} /></div>
      </section>
    </div>
  </PlayerPortalShell>;
}

function SectionTitle({ id, title, detail }: { id: string; title: string; detail: string }) { return <div><h3 className="text-base font-semibold text-slate-950" id={id}>{title}</h3><p className="mt-1 text-sm text-slate-500">{detail}</p></div>; }
function Info({ label, value }: { label: string; value: string | null }) { return <div className="min-w-0 rounded-xl bg-slate-50 p-4"><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-1 break-words text-sm font-semibold text-slate-900">{value?.trim() || "Belum diisi"}</p></div>; }
function formatDate(value: Date) { return new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(value); }
