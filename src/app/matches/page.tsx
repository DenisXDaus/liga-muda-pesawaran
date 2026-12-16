import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getPublicMatches } from "@/lib/dal/matches";
import { matchStatusLabel } from "@/lib/match-rules";

export default async function PublicMatchesPage({ searchParams }: PageProps<"/matches">) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-5xl px-4 py-8"><div className="h-80 animate-pulse rounded-2xl bg-slate-100" /></main>}>
      <PublicMatchList searchParams={searchParams} />
    </Suspense>
  );
}

async function PublicMatchList({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  await connection();
  const params = await searchParams;
  const rawQuery = typeof params.q === "string" ? params.q : "";
  const matches = await getPublicMatches(rawQuery);
  const search = rawQuery.trim().slice(0, 100);
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <p className="text-xs font-bold tracking-[0.16em] text-sky-700">JADWAL & HASIL</p>
      <h1 className="mt-2 text-2xl font-semibold text-slate-900">Pertandingan Liga Muda</h1>
      <form action="/matches" className="mt-5 flex gap-2">
        <input className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-200 px-4 text-sm" defaultValue={search} name="q" placeholder="Cari klub atau kode pertandingan" />
        <button className="min-h-11 rounded-xl bg-sky-700 px-4 text-sm font-semibold text-white" type="submit">Cari</button>
      </form>
      {matches.length === 0 ? <p className="mt-5 rounded-2xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">Belum ada pertandingan.</p> : (
        <div className="mt-5 space-y-3">
          {matches.map((match) => (
            <Link className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" href={`/matches/${match.id}`} key={match.id}>
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div><p className="text-xs font-semibold text-sky-700">{match.competition.name} · {match.competition.ageCategory.name}</p><p className="mt-1 font-semibold text-slate-900">{match.homeEntry.club.name} vs {match.awayEntry.club.name}</p><p className="mt-1 text-xs text-slate-500">{formatDate(match.kickoffAt)}{match.venue ? ` · ${match.venue}` : ""}</p></div>
                <div className="flex items-center gap-3"><span className="text-lg font-bold text-slate-900">{match.homeScore ?? "-"} : {match.awayScore ?? "-"}</span><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{matchStatusLabel(match.status)}</span></div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(value);
}
