import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { getCompetitionPlayerStats } from "@/lib/dal/matches";

export default function PlayerStatsPage({ params }: PageProps<"/stats/[competitionId]">) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-5xl px-4 py-8"><div className="h-80 animate-pulse rounded-2xl bg-slate-100" /></main>}>
      <PlayerStatsContent params={params} />
    </Suspense>
  );
}

async function PlayerStatsContent({ params }: { params: Promise<{ competitionId: string }> }) {
  await connection();
  const { competitionId } = await params;
  const data = await getCompetitionPlayerStats(competitionId);
  if (!data) notFound();

  const topScorer = data.rows.find((row) => row.goals > 0) ?? null;
  const topAssist = [...data.rows].sort((a, b) => b.assists - a.assists || b.goals - a.goals).find((row) => row.assists > 0) ?? null;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link className="text-sm font-semibold text-sky-700 hover:underline" href="/#jadwal">
          ← Beranda
        </Link>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <Link className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50" href={`/standings/${competitionId}`}>
            Klasemen resmi
          </Link>
          <Link className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50" href="/matches">
            Semua jadwal
          </Link>
        </div>
      </div>

      <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <p className="text-xs font-bold tracking-[0.16em] text-sky-700">TOP SKOR & STATISTIK PEMAIN</p>
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">{data.competition.name}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {data.competition.season.name} · {data.competition.ageCategory.name}
        </p>

        {(topScorer || topAssist) && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {topScorer && (
              <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
                <p className="text-[10px] font-bold tracking-[0.16em] text-sky-800">TOP SKOR SEMENTARA</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{topScorer.name}</p>
                <p className="text-xs text-slate-600">{topScorer.clubName} · {topScorer.goals} gol</p>
              </div>
            )}
            {topAssist && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                <p className="text-[10px] font-bold tracking-[0.16em] text-emerald-800">TOP ASSIST SEMENTARA</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{topAssist.name}</p>
                <p className="text-xs text-slate-600">{topAssist.clubName} · {topAssist.assists} assist</p>
              </div>
            )}
          </div>
        )}

        {data.rows.length === 0 ? (
          <p className="mt-6 rounded-xl bg-slate-50 p-8 text-center text-sm text-slate-500">
            Belum ada statistik resmi pemain.
          </p>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-3">Pemain</th>
                  <th className="px-3 py-3">Klub</th>
                  <th className="px-3 py-3 text-center">Main</th>
                  <th className="px-3 py-3 text-center">Gol</th>
                  <th className="px-3 py-3 text-center">Assist</th>
                  <th className="px-3 py-3 text-center">Kuning</th>
                  <th className="px-3 py-3 text-center">Merah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rows.map((row) => (
                  <tr key={row.playerId}>
                    <td className="px-3 py-4 font-semibold text-slate-900">{row.name}</td>
                    <td className="px-3 py-4 text-slate-600">{row.clubName}</td>
                    <td className="px-3 py-4 text-center">{row.appearances}</td>
                    <td className="px-3 py-4 text-center font-bold text-sky-800">{row.goals}</td>
                    <td className="px-3 py-4 text-center">{row.assists}</td>
                    <td className="px-3 py-4 text-center">{row.yellowCards}</td>
                    <td className="px-3 py-4 text-center">{row.redCards}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-xs leading-5 text-slate-500">
          Statistik dihitung hanya dari pertandingan berstatus selesai dan telah disetujui Admin. Gol bunuh diri tidak dihitung sebagai gol pemain.
        </p>
      </section>
    </main>
  );
}
