import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getCoachMatches } from "@/lib/dal/matches";
import { matchStatusLabel, PENDING_MATCH_MIGRATION_MESSAGE } from "@/lib/match-rules";

export default function CoachMatchesPage() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white" />}>
      <CoachMatchList />
    </Suspense>
  );
}

async function CoachMatchList() {
  await connection();
  const { club, matches, migrationRequired } = await getCoachMatches();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">PERTANDINGAN KLUB</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">
          Jadwal & susunan pemain{club ? ` · ${club.name}` : ""}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Lihat jadwal klub Anda dan siapkan susunan pemain sebelum pertandingan dimulai.
        </p>
      </div>

      {migrationRequired && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="alert">
          {PENDING_MATCH_MIGRATION_MESSAGE}
        </p>
      )}

      {!club ? (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Penugasan klub aktif Anda belum tersedia. Hubungi Admin Liga.
        </p>
      ) : matches.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Belum ada jadwal pertandingan untuk {club.name}.
        </p>
      ) : (
        <div className="space-y-3">
          {matches.map((match) => (
            <Link
              className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-300"
              href={`/coach/matches/${match.id}`}
              key={match.id}
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-semibold text-emerald-800">
                    {match.competition.name} · {match.competition.ageCategory.name}
                    {match.round ? ` · Putaran ${match.round} (Leg ${match.leg})` : ""}
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {match.homeEntry.club.name} <span className="text-slate-400">vs</span> {match.awayEntry.club.name}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDate(match.kickoffAt)}
                    {match.venue ? ` · ${match.venue}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-lg font-bold tabular-nums text-slate-900">
                    {match.homeScore ?? "-"} : {match.awayScore ?? "-"}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {matchStatusLabel(match.status)}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(value);
}
