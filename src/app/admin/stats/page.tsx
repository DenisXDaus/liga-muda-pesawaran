import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getCompetitionPlayerStats } from "@/lib/dal/matches";
import { getCompetitions } from "@/lib/dal/season-competitions";

export default function AdminStatsPage({
  searchParams,
}: {
  searchParams: Promise<{ competitionId?: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white" />}>
      <AdminStatsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminStatsContent({
  searchParams,
}: {
  searchParams: Promise<{ competitionId?: string }>;
}) {
  await connection();
  const [{ competitionId }, competitions] = await Promise.all([
    searchParams,
    getCompetitions(),
  ]);

  const selectedId =
    competitionId && competitions.some((c) => c.id === competitionId)
      ? competitionId
      : competitions[0]?.id;
  const stats = selectedId ? await getCompetitionPlayerStats(selectedId) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">PERTANDINGAN</p>
          <h2 className="mt-1 text-2xl font-semibold text-slate-900">Top Skor & Statistik Pemain</h2>
          <p className="mt-1 text-sm text-slate-500">
            Statistik resmi pemain dari pertandingan yang telah disetujui Admin (gol bunuh diri tidak dihitung sebagai gol pemain).
          </p>
        </div>
        {selectedId && (
          <Link className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50" href={`/stats/${selectedId}`}>
            Buka versi publik ↗
          </Link>
        )}
      </div>

      {competitions.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Belum ada kompetisi yang terdaftar.
        </p>
      ) : (
        <>
          <form action="/admin/stats" className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <label className="text-xs font-semibold text-slate-600" htmlFor="competitionId">Pilih kompetisi:</label>
            <select
              className="min-h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm"
              defaultValue={selectedId}
              id="competitionId"
              name="competitionId"
            >
              {competitions.map((comp) => (
                <option key={comp.id} value={comp.id}>
                  {comp.name} · {comp.season.name} ({comp.ageCategory.name})
                </option>
              ))}
            </select>
            <button className="min-h-10 rounded-xl bg-[#123d2e] px-4 text-sm font-semibold text-white" type="submit">
              Tampilkan
            </button>
          </form>

          {!stats || stats.rows.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Belum ada statistik resmi pemain pada kompetisi terpilih.
            </p>
          ) : (
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Pemain</th>
                      <th className="px-4 py-3">Klub</th>
                      <th className="px-3 py-3 text-center">Main</th>
                      <th className="px-3 py-3 text-center">Gol</th>
                      <th className="px-3 py-3 text-center">Assist</th>
                      <th className="px-3 py-3 text-center">Kuning</th>
                      <th className="px-3 py-3 text-center">Merah</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stats.rows.map((row) => (
                      <tr key={row.playerId}>
                        <td className="px-4 py-3.5 font-semibold text-slate-900">
                          <Link className="hover:text-emerald-800 hover:underline" href={`/admin/players/${row.playerId}`}>
                            {row.name}
                          </Link>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">{row.clubName}</td>
                        <td className="px-3 py-3.5 text-center">{row.appearances}</td>
                        <td className="px-3 py-3.5 text-center font-bold text-emerald-900">{row.goals}</td>
                        <td className="px-3 py-3.5 text-center">{row.assists}</td>
                        <td className="px-3 py-3.5 text-center">{row.yellowCards}</td>
                        <td className="px-3 py-3.5 text-center">{row.redCards}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
