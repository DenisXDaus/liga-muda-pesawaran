import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getRefereeMatches } from "@/lib/dal/matches";
import { matchStatusLabel } from "@/lib/match-rules";

export default function RefereePage() {
  return <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white" />}><RefereeMatches /></Suspense>;
}

async function RefereeMatches() {
  await connection();
  const matches = await getRefereeMatches();
  return (
    <div className="space-y-6">
      <div><p className="text-xs font-bold tracking-[0.16em] text-emerald-800">PENUGASAN WASIT</p><h1 className="mt-1 text-2xl font-semibold text-slate-900">Pertandingan saya</h1></div>
      {matches.length === 0 ? <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Belum ada pertandingan yang ditugaskan kepada Anda.</p> : (
        <div className="space-y-3">
          {matches.map((match) => (
            <Link className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-emerald-300" href={`/referee/matches/${match.id}`} key={match.id}>
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div><p className="text-xs font-semibold text-emerald-800">{match.competition.name} · {match.competition.ageCategory.name}</p><p className="mt-1 font-semibold text-slate-900">{match.homeEntry.club.name} vs {match.awayEntry.club.name}</p><p className="mt-1 text-xs text-slate-500">{formatDate(match.kickoffAt)}{match.venue ? ` · ${match.venue}` : ""}</p></div>
                <div className="flex items-center gap-3"><span className="text-lg font-bold text-slate-900">{match.homeScore ?? "-"} : {match.awayScore ?? "-"}</span><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{matchStatusLabel(match.status)}</span></div>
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
