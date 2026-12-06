import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getCoachDashboardData } from "@/lib/dal/players";

export default function CoachDashboardPage() {
  return <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}><CoachDashboard /></Suspense>;
}

async function CoachDashboard() {
  await connection();
  const data = await getCoachDashboardData();
  return (
    <div className="space-y-6">
      <header className="rounded-3xl bg-[#123d2e] p-6 text-white shadow-sm sm:p-8">
        <p className="text-[10px] font-bold tracking-[0.18em] text-lime-300">LIGA MUDA PESAWARAN</p>
        <h1 className="mt-2 text-2xl font-semibold">Dashboard Coach</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-100">Kelola pemain dan periksa kelengkapan dokumen dari klub yang sedang ditugaskan kepada Anda.</p>
      </header>
      <section aria-label="Ringkasan Coach" className="grid gap-4 sm:grid-cols-3">
        <Summary label="Klub penugasan aktif" value={data.clubs.length} />
        <Summary label="Pemain aktif" value={data.playerCount} />
        <Summary label="Dokumen menunggu pemeriksaan Coach" value={data.documentsToCheck} />
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold text-slate-900">Klub penugasan</h2><p className="mt-1 text-sm text-slate-500">Daftar ini mengikuti penugasan aktif yang tercatat.</p></div><Link className="rounded-xl bg-[#123d2e] px-4 py-3 text-sm font-semibold text-white" href="/coach/players">Buka manajemen pemain</Link></div>
        {data.clubs.length ? <ul className="mt-5 divide-y divide-slate-100">{data.clubs.map((club) => <li className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm" key={club.id}><div className="flex min-w-0 items-center gap-3"><ClubLogo logoUrl={club.logoUrl} name={club.name} /><span className="truncate font-semibold text-slate-800">{club.name}</span></div><span className="text-slate-500">{data.clubs.length === 1 ? "Klub penugasan Anda" : "Klub dalam penugasan Anda"}</span></li>)}</ul> : <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Belum ada penugasan klub aktif. Hubungi Admin Liga untuk memperbarui penugasan.</p>}
      </section>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: number }) { return <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p></div>; }

function ClubLogo({ logoUrl, name }: { logoUrl: string | null; name: string }) {
  let safeUrl: string | null = null;
  try { const url = logoUrl ? new URL(logoUrl) : null; if (url && (url.protocol === "http:" || url.protocol === "https:")) safeUrl = url.toString(); }
  catch { /* Ignore invalid legacy URLs and use initials. */ }
  return <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-emerald-900">{safeUrl ? <>
    {/* Legacy URLs and Cloudinary images are displayed without Next image optimization. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img alt="" className="h-full w-full bg-white object-contain p-1" height={40} loading="lazy" referrerPolicy="no-referrer" src={safeUrl} width={40} />
  </> : name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span>;
}
