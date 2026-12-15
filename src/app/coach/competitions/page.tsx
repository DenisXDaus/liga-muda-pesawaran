import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { CompetitionStatus, RegistrationStatus } from "@/generated/prisma/enums";
import { getCoachCompetitionList } from "@/lib/dal/coach-competition-registration";

const competitionLabels: Record<CompetitionStatus, string> = {
  DRAFT: "Draf",
  REGISTRATION: "Pendaftaran",
  ACTIVE: "Aktif",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export default function CoachCompetitionsPage({ searchParams }: PageProps<"/coach/competitions">) {
  return <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white" />}><CompetitionList searchParams={searchParams} /></Suspense>;
}

async function CompetitionList({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await connection();
  const { q } = await searchParams;
  const data = await getCoachCompetitionList(q);
  const search = q?.trim().slice(0, 100) ?? "";

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">PENDAFTARAN KOMPETISI</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">Kompetisi tersedia</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
          Pilih kompetisi yang kategori usianya sesuai dengan penugasan aktif klub Anda.
        </p>
      </div>

      {data.warning && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900" role="status">
          {data.warning}
        </p>
      )}

      {data.club && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Klub penugasan aktif</p>
          <p className="mt-1 text-lg font-semibold text-slate-900">{data.club.name}</p>
          {data.club.city && <p className="mt-1 text-sm text-slate-500">{data.club.city}</p>}
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <form action="/coach/competitions" className="flex flex-col gap-2 border-b border-slate-100 p-4 sm:flex-row sm:p-5">
          <label className="sr-only" htmlFor="q">Cari kompetisi</label>
          <input
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
            defaultValue={search}
            id="q"
            maxLength={100}
            name="q"
            placeholder="Cari nama kompetisi atau musim"
          />
          <button className="min-h-11 rounded-xl bg-[#123d2e] px-5 text-sm font-semibold text-white" type="submit">Cari</button>
        </form>

        {data.competitions.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <p className="font-semibold text-slate-800">Belum ada kompetisi tersedia</p>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
              Tidak ada kompetisi aktif atau periode pendaftaran pada kategori usia penugasan Anda saat ini.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 p-4 sm:p-5 md:grid-cols-2 xl:grid-cols-3">
            {data.competitions.map((competition) => (
              <article className="flex flex-col rounded-2xl border border-slate-200 p-5" key={competition.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-emerald-800">{competition.season.name}</p>
                    <h2 className="mt-1 text-lg font-semibold text-slate-900">{competition.name}</h2>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${competition.registrationOpen ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
                    {competition.registrationOpen ? "Pendaftaran dibuka" : competitionLabels[competition.status]}
                  </span>
                </div>
                <p className="mt-3 text-sm text-slate-500">
                  {competition.ageCategory.name} · {competition.ageCategory.minAge}–{competition.ageCategory.maxAge} tahun
                </p>
                {competition.clubEntry && (
                  <p className={`mt-3 rounded-lg px-3 py-2 text-xs font-semibold ${competition.clubEntry.status === RegistrationStatus.APPROVED ? "bg-emerald-50 text-emerald-800" : competition.clubEntry.status === RegistrationStatus.REJECTED ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"}`}>
                    Status klub: {competition.clubEntry.status === RegistrationStatus.APPROVED ? "Disetujui" : competition.clubEntry.status === RegistrationStatus.REJECTED ? "Ditolak" : competition.clubEntry.status === RegistrationStatus.WITHDRAWN ? "Ditarik" : "Menunggu"}
                  </p>
                )}
                {competition.clubEntry?.rejectionReason && (
                  <p className="mt-2 text-xs leading-5 text-rose-700">Alasan: {competition.clubEntry.rejectionReason}</p>
                )}
                <Link
                  className="mt-auto inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
                  href={`/coach/competitions/${competition.id}`}
                >
                  Lihat detail
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
