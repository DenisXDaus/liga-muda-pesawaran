import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import ClubLogo from "@/components/club-logo";
import MatchLivePoll from "@/components/match-live-poll";
import { getAdminMatches } from "@/lib/dal/matches";
import { isLiveMatchStatus, isSubmittedMatchStatus, matchStatusLabel, PENDING_MATCH_MIGRATION_MESSAGE } from "@/lib/match-rules";

export default function AdminLivePage() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white" />}>
      <AdminLiveCenter />
    </Suspense>
  );
}

async function AdminLiveCenter() {
  await connection();
  const { matches, migrationRequired } = await getAdminMatches();
  const liveMatches = matches.filter((m) => isLiveMatchStatus(m.status));
  const pendingReview = matches.filter((m) => isSubmittedMatchStatus(m.status));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">PERTANDINGAN OPERASIONAL</p>
          <h2 className="mt-1 text-2xl font-semibold text-slate-900">Live Match & Verifikasi Hasil</h2>
          <p className="mt-1 text-sm text-slate-500">
            Pantau pertandingan yang sedang berlangsung dan hasil yang menunggu persetujuan resmi Admin.
          </p>
        </div>
        <Link className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50" href="/admin/matches">
          Semua jadwal pertandingan
        </Link>
      </div>

      <MatchLivePoll enabled={liveMatches.length > 0 || pendingReview.length > 0} />

      {migrationRequired && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="alert">
          {PENDING_MATCH_MIGRATION_MESSAGE}
        </p>
      )}

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="size-2.5 animate-pulse rounded-full bg-rose-600" />
          <h3 className="text-base font-semibold text-slate-900">Sedang berlangsung ({liveMatches.length})</h3>
        </div>
        {liveMatches.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Tidak ada pertandingan berstatus LIVE atau Istirahat saat ini.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {liveMatches.map((match) => (
              <Link
                className="block rounded-2xl border border-rose-200 bg-white p-5 shadow-sm transition hover:border-rose-400"
                href={`/admin/matches/${match.id}`}
                key={match.id}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-emerald-800">{match.competition.name} · {match.competition.ageCategory.name}</span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 font-bold text-rose-700">
                    <span className="size-1.5 animate-pulse rounded-full bg-rose-600" />
                    {matchStatusLabel(match.status)}
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
                  <div className="flex flex-col items-center gap-1.5">
                    <ClubLogo logoUrl={match.homeEntry.club.logoUrl} name={match.homeEntry.club.name} />
                    <p className="text-xs font-semibold text-slate-900">{match.homeEntry.club.name}</p>
                  </div>
                  <p className="rounded-xl bg-[#0d2d22] px-4 py-2 text-xl font-black tabular-nums text-white">
                    {match.homeScore ?? 0} : {match.awayScore ?? 0}
                  </p>
                  <div className="flex flex-col items-center gap-1.5">
                    <ClubLogo logoUrl={match.awayEntry.club.logoUrl} name={match.awayEntry.club.name} />
                    <p className="text-xs font-semibold text-slate-900">{match.awayEntry.club.name}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="text-base font-semibold text-slate-900">Menunggu verifikasi & persetujuan Admin ({pendingReview.length})</h3>
        {pendingReview.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada hasil pertandingan yang menunggu verifikasi Admin.
          </p>
        ) : (
          <div className="space-y-3">
            {pendingReview.map((match) => (
              <Link
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-white p-5 shadow-sm transition hover:border-amber-400"
                href={`/admin/matches/${match.id}`}
                key={match.id}
              >
                <div>
                  <p className="text-xs font-semibold text-amber-800">{match.competition.name} · {match.competition.ageCategory.name}</p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {match.homeEntry.club.name} <span className="text-slate-400">vs</span> {match.awayEntry.club.name}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-lg font-bold tabular-nums text-slate-900">{match.homeScore ?? 0} : {match.awayScore ?? 0}</span>
                  <span className="rounded-xl bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-900">Periksa & setujui →</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
