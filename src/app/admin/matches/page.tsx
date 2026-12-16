import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { MatchStatus } from "@/generated/prisma/enums";
import { getAdminMatches, getMatchFormOptions } from "@/lib/dal/matches";
import { matchStatusLabel, PENDING_MATCH_MIGRATION_MESSAGE, selectableAdminFilterStatuses } from "@/lib/match-rules";
import MatchCreateForm from "./_components/match-create-form";
import MatchGenerateForm from "./_components/match-generate-form";

export default function AdminMatchesPage({ searchParams }: PageProps<"/admin/matches">) {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white" />}>
      <MatchList searchParams={searchParams} />
    </Suspense>
  );
}

async function MatchList({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; competitionId?: string }>;
}) {
  await connection();
  const query = await searchParams;
  const status = Object.values(MatchStatus).includes(query.status as MatchStatus)
    ? (query.status as MatchStatus)
    : "ALL";
  const [matchResult, options] = await Promise.all([
    getAdminMatches(query.q, status, query.competitionId),
    getMatchFormOptions(),
  ]);
  const matches = matchResult.matches;
  const migrationRequired = matchResult.migrationRequired || options.migrationRequired;
  const search = query.q?.trim().slice(0, 100) ?? "";

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">MANAJEMEN PERTANDINGAN</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">Jadwal & pertandingan</h1>
      </div>
      {migrationRequired && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="alert">
          {PENDING_MATCH_MIGRATION_MESSAGE} Jalankan <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">pnpm exec prisma migrate deploy</code> untuk mengaktifkan modul ini.
        </p>
      )}
      <MatchGenerateForm competitions={options.competitions} />
      <MatchCreateForm competitions={options.competitions} referees={options.referees} />
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <form action="/admin/matches" className="grid gap-2 border-b border-slate-100 p-4 sm:grid-cols-[1fr_200px_180px_auto] sm:p-5">
          <input
            className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm"
            defaultValue={search}
            name="q"
            placeholder="Cari kode, klub, atau lokasi"
          />
          <select
            className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm"
            defaultValue={query.competitionId ?? ""}
            name="competitionId"
          >
            <option value="">Semua kompetisi</option>
            {options.competitions.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
          <select
            className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm"
            defaultValue={status}
            name="status"
          >
            <option value="ALL">Semua status</option>
            {selectableAdminFilterStatuses.map((item) => (
              <option key={item} value={item}>{matchStatusLabel(item)}</option>
            ))}
          </select>
          <button className="min-h-11 rounded-xl bg-[#123d2e] px-4 text-sm font-semibold text-white" type="submit">
            Filter
          </button>
        </form>
        {matches.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">Belum ada jadwal pertandingan.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {matches.map((match) => (
              <Link
                className="grid gap-3 p-4 hover:bg-slate-50 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5"
                href={`/admin/matches/${match.id}`}
                key={match.id}
              >
                <div>
                  <p className="text-xs font-semibold text-emerald-800">
                    {match.competition.name} · {match.competition.ageCategory.name}
                    {match.code ? ` · ${match.code}` : ""}
                    {match.round ? ` · Putaran ${match.round} (Leg ${match.leg})` : ""}
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {match.homeEntry.club.name} <span className="text-slate-400">vs</span> {match.awayEntry.club.name}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDate(match.kickoffAt)}
                    {match.venue ? ` · ${match.venue}` : ""}
                    {match.referee ? ` · Wasit: ${match.referee.fullName}` : " · Belum ada Wasit"}
                  </p>
                </div>
                <div className="flex items-center gap-3 sm:text-right">
                  <span className="text-lg font-bold tabular-nums text-slate-900">
                    {match.homeScore ?? "-"} : {match.awayScore ?? "-"}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {matchStatusLabel(match.status)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(value);
}
