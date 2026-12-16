import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import PlayerPortalShell from "@/components/player/player-portal-shell";
import { getPlayerMatches } from "@/lib/dal/matches";
import { matchStatusLabel, PENDING_MATCH_MIGRATION_MESSAGE } from "@/lib/match-rules";

export default function PlayerMatchesPage() {
  return (
    <Suspense fallback={<div className="min-h-80 animate-pulse rounded-3xl bg-slate-200" />}>
      <PlayerMatchesContent />
    </Suspense>
  );
}

async function PlayerMatchesContent() {
  await connection();
  const data = await getPlayerMatches();
  if (!data) notFound();

  return (
    <PlayerPortalShell clubName={data.profile.club.name} email={data.email} name={data.profile.fullName}>
      <div className="space-y-6">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-emerald-800">JADWAL & HASIL KLUB</p>
          <h2 className="mt-1 text-2xl font-semibold text-slate-900">Pertandingan {data.profile.club.name}</h2>
          <p className="mt-1 text-sm text-slate-500">
            Pantau jadwal bertanding, status LIVE, dan hasil resmi kompetisi klubmu.
          </p>
        </div>

        {data.migrationRequired && (
          <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="alert">
            {PENDING_MATCH_MIGRATION_MESSAGE}
          </p>
        )}

        {data.matches.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Belum ada jadwal pertandingan untuk klubmu.
          </p>
        ) : (
          <div className="space-y-3">
            {data.matches.map((match) => (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" key={match.id}>
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs font-semibold text-emerald-800">
                      {match.competition.name} · {match.competition.ageCategory.name}
                    </p>
                    <p className="mt-1 font-semibold text-slate-900">
                      {match.homeEntry.club.name} <span className="text-slate-400">vs</span> {match.awayEntry.club.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDate(match.kickoffAt)}
                      {match.venue ? ` · ${match.venue}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-lg font-bold tabular-nums text-slate-900">
                      {match.homeScore ?? "-"} : {match.awayScore ?? "-"}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {matchStatusLabel(match.status)}
                    </span>
                    <Link
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                      href={`/matches/${match.id}`}
                    >
                      Detail
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PlayerPortalShell>
  );
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(value);
}
