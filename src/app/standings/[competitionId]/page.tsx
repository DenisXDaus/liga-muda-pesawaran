import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import ClubLogo from "@/components/club-logo";
import { getCompetitionStanding } from "@/lib/dal/matches";

export default function StandingsPage({ params }: PageProps<"/standings/[competitionId]">) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-5xl px-4 py-8"><div className="h-80 animate-pulse rounded-2xl bg-slate-100" /></main>}>
      <StandingsContent params={params} />
    </Suspense>
  );
}

async function StandingsContent({ params }: { params: Promise<{ competitionId: string }> }) {
  await connection();
  const { competitionId } = await params;
  const data = await getCompetitionStanding(competitionId);
  if (!data) notFound();

  const hasAdjustments = data.rows.some((row) => row.adjustmentPoints !== 0);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link className="text-sm font-semibold text-sky-700 hover:underline" href="/#klasemen">
          ← Beranda
        </Link>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <Link className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50" href={`/stats/${competitionId}`}>
            Top skor & statistik
          </Link>
          <Link className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50" href="/matches">
            Semua jadwal
          </Link>
        </div>
      </div>

      <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <p className="text-xs font-bold tracking-[0.16em] text-sky-700">KLASEMEN RESMI</p>
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">{data.competition.name}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {data.competition.season.name} · {data.competition.ageCategory.name}
        </p>

        {data.rows.length === 0 ? (
          <p className="mt-6 rounded-xl bg-slate-50 p-8 text-center text-sm text-slate-500">
            Belum ada klub peserta yang disetujui pada kompetisi ini.
          </p>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-3">Pos</th>
                  <th className="px-3 py-3">Klub</th>
                  <th className="px-3 py-3 text-center">P</th>
                  <th className="px-3 py-3 text-center">W</th>
                  <th className="px-3 py-3 text-center">D</th>
                  <th className="px-3 py-3 text-center">L</th>
                  <th className="px-3 py-3 text-center">GF</th>
                  <th className="px-3 py-3 text-center">GA</th>
                  <th className="px-3 py-3 text-center">GD</th>
                  <th className="px-3 py-3 text-right">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-3 py-4 font-semibold text-slate-500">{row.position}</td>
                    <td className="px-3 py-4 font-semibold text-slate-900">
                      <div className="flex items-center gap-3">
                        <ClubLogo logoUrl={row.logoUrl} name={row.clubName} />
                        <span>
                          {row.clubName}
                          {row.adjustmentPoints !== 0 && (
                            <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                              {row.adjustmentPoints > 0 ? `+${row.adjustmentPoints}` : row.adjustmentPoints} adj
                            </span>
                          )}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-4 text-center">{row.played}</td>
                    <td className="px-3 py-4 text-center">{row.won}</td>
                    <td className="px-3 py-4 text-center">{row.drawn}</td>
                    <td className="px-3 py-4 text-center">{row.lost}</td>
                    <td className="px-3 py-4 text-center">{row.goalsFor}</td>
                    <td className="px-3 py-4 text-center">{row.goalsAgainst}</td>
                    <td className="px-3 py-4 text-center">{row.goalDifference}</td>
                    <td className="px-3 py-4 text-right font-bold text-sky-800">{row.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-4 text-xs leading-5 text-slate-500">
          Klasemen hanya menghitung hasil pertandingan yang telah disetujui Admin (Menang = {data.competition.winPoints}, Seri = {data.competition.drawPoints}, Kalah = {data.competition.lossPoints}). Urutan tie-break resmi: Poin{hasAdjustments ? " (termasuk penyesuaian klasemen)" : ""}, Selisih Gol (GD), Gol Memasukkan (GF), lalu Nama Klub.
        </p>
      </section>
    </main>
  );
}
