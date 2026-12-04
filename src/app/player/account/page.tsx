import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import PlayerPortalShell from "@/components/player/player-portal-shell";
import { getPlayerPortalProfile } from "@/app/player/_components/player-portal-data";

export default function PlayerAccountPage() {
  return <Suspense fallback={<div className="min-h-80 animate-pulse rounded-3xl bg-slate-200" />}><AccountContent /></Suspense>;
}

async function AccountContent() {
  await connection();
  const player = await getPlayerPortalProfile();
  return <PlayerPortalShell name={player.fullName} email={player.accountEmail} clubName={player.club.name}>
    <div className="mx-auto max-w-4xl space-y-6">
      <header><p className="text-xs font-semibold tracking-[0.12em] text-emerald-800">PENGATURAN AKUN</p><h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">Akun</h2><p className="mt-2 text-sm leading-6 text-slate-600">Informasi akun yang digunakan untuk masuk ke Portal Player.</p></header>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h3 className="text-base font-semibold text-slate-950">Informasi akun</h3>
        <dl className="mt-5 divide-y divide-slate-100">
          <AccountRow label="Nama pemain" value={player.fullName} />
          <AccountRow label="Email login" value={player.accountEmail || "Email tidak tersedia"} />
          <AccountRow label="Klub" value={player.club.name} />
          <AccountRow label="Peran" value="Player" />
        </dl>
        <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">Perubahan email atau akses akun dibantu oleh Admin agar data akun tetap terlindungi.</p>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h3 className="text-base font-semibold text-slate-950">Profil dan dokumen</h3>
        <p className="mt-1 text-sm text-slate-600">Kelola informasi pemain dan berkas pendaftaran dari halaman masing-masing.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50" href="/player/profile">Buka profil</Link>
          <Link className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#123d2e] px-4 text-sm font-semibold text-white hover:bg-emerald-900" href="/player/documents">Buka dokumen</Link>
        </div>
      </section>
    </div>
  </PlayerPortalShell>;
}

function AccountRow({ label, value }: { label: string; value: string }) { return <div className="grid gap-1 py-4 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-4"><dt className="text-sm text-slate-500">{label}</dt><dd className="break-words text-sm font-semibold text-slate-900">{value}</dd></div>; }
