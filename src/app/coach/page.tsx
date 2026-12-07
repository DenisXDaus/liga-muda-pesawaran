import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import ClubLogo from "@/components/club-logo";
import { getCoachDashboardData } from "@/lib/dal/players";

export default function CoachDashboardPage() {
  return <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}><CoachDashboard /></Suspense>;
}

async function CoachDashboard() {
  await connection();
  const data = await getCoachDashboardData();
  return (
    <div className="space-y-6">
      <header className="rounded-3xl bg-[#123d2e] p-5 text-white shadow-sm sm:p-8">
        <p className="text-[10px] font-bold tracking-[0.18em] text-lime-300">LIGA MUDA PESAWARAN</p>
        <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">Dashboard Coach</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-100">Kelola pemain dan periksa kelengkapan dokumen dari klub yang sedang ditugaskan kepada Anda.</p>
      </header>
      <section aria-label="Ringkasan Coach" className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        <Summary label="Klub penugasan aktif" value={data.clubs.length} />
        <Summary label="Pemain aktif" value={data.playerCount} />
        <Summary label="Dokumen menunggu pemeriksaan Coach" value={data.documentsToCheck} />
      </section>
      {data.assignmentWarning && <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900" role="status">{data.assignmentWarning}</p>}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Klub penugasan</h2>
            <p className="mt-1 text-sm text-slate-500">Daftar ini mengikuti penugasan aktif yang tercatat.</p>
          </div>
          <Link className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#123d2e] px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800 focus-visible:ring-offset-2 sm:w-auto" href="/coach/players">
            Buka manajemen pemain
          </Link>
        </div>
        {data.clubs.length ? (
          <ul className="mt-5 divide-y divide-slate-100">
            {data.clubs.map((club) => (
              <li className="flex flex-col gap-2 py-4 text-sm sm:flex-row sm:items-center sm:justify-between" key={club.id}>
                <div className="flex min-w-0 items-center gap-3">
                  <ClubLogo logoUrl={club.logoUrl} name={club.name} />
                  <span className="break-words font-semibold text-slate-800">{club.name}</span>
                </div>
                <span className="text-xs text-slate-500 sm:text-sm">{data.clubs.length === 1 ? "Klub penugasan Anda" : "Klub dalam penugasan Anda"}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
            Belum ada penugasan klub aktif. Hubungi Admin Liga untuk memperbarui penugasan.
          </p>
        )}
      </section>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: number }) { return <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><p className="text-xs leading-5 text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">{value}</p></div>; }
