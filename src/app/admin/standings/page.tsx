import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import ClubLogo from "@/components/club-logo";
import { getCompetitionStanding } from "@/lib/dal/matches";
import { getCompetitions } from "@/lib/dal/season-competitions";

export default function AdminStandingsPage({
  searchParams,
}: {
  searchParams: Promise<{ competitionId?: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white" />}>
      <AdminStandingsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminStandingsContent({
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
  const standing = selectedId ? await getCompetitionStanding(selectedId) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">PERTANDINGAN</p>
          <h2 className="mt-1 text-2xl font-semibold text-slate-900">Klasemen Resmi</h2>
          <p className="mt-1 text-sm text-slate-500">
            Klasemen dihitung otomatis dari hasil pertandingan yang telah disetujui Admin dan penyesuaian poin resmi.
          </p>
        </div>
        {selectedId && (
          <Link className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50" href={`/standings/${selectedId}`}>
            Buka versi publik ↗
          </Link>
        )}
      </div>

      {competitions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
          <p className="text-sm text-slate-500">Belum ada kompetisi yang terdaftar.</p>
          <Link className="mt-4 inline-flex rounded-xl bg-[#123d2e] px-4 py-2 text-xs font-semibold text-white" href="/admin/competitions/new">
            Buat kompetisi
          </Link>
        </div>
      ) : (
        <>
          <form action="/admin/standings" className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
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

          {!standing ? (
            <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Klasemen hanya tersedia untuk kompetisi yang bukan Draf/Dibatalkan. Ubah status kompetisi ke Pendaftaran atau Aktif untuk menampilkan klasemen.
            </p>
          ) : standing.rows.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Belum ada klub peserta yang disetujui pada kompetisi ini.
            </p>
          ) : (
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Pos</th>
                      <th className="px-4 py-3">Klub</th>
                      <th className="px-3 py-3 text-center">Main</th>
                      <th className="px-3 py-3 text-center">M</th>
                      <th className="px-3 py-3 text-center">S</th>
                      <th className="px-3 py-3 text-center">K</th>
                      <th className="px-3 py-3 text-center">GM</th>
                      <th className="px-3 py-3 text-center">GK</th>
                      <th className="px-3 py-3 text-center">SG</th>
                      <th className="px-4 py-3 text-right">Poin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {standing.rows.map((row) => (
                      <tr key={row.id}>
                        <td className="px-4 py-3.5 font-semibold text-slate-500">{row.position}</td>
                        <td className="px-4 py-3.5 font-semibold text-slate-900">
                          <div className="flex items-center gap-3">
                            <ClubLogo logoUrl={row.logoUrl} name={row.clubName} />
                            <Link className="hover:text-emerald-800 hover:underline" href={`/admin/clubs/${row.clubId}`}>
                              {row.clubName}
                            </Link>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-center">{row.played}</td>
                        <td className="px-3 py-3.5 text-center">{row.won}</td>
                        <td className="px-3 py-3.5 text-center">{row.drawn}</td>
                        <td className="px-3 py-3.5 text-center">{row.lost}</td>
                        <td className="px-3 py-3.5 text-center">{row.goalsFor}</td>
                        <td className="px-3 py-3.5 text-center">{row.goalsAgainst}</td>
                        <td className="px-3 py-3.5 text-center">{row.goalDifference}</td>
                        <td className="px-4 py-3.5 text-right font-bold text-emerald-900">{row.points}</td>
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
