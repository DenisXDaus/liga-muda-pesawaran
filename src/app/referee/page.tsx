import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import ClubLogo from "@/components/club-logo";
import { getRefereeMatches } from "@/lib/dal/matches";
import {
  isApprovedMatchStatus,
  isLiveMatchStatus,
  isSubmittedMatchStatus,
  isUpcomingMatchStatus,
  matchStatusLabel,
} from "@/lib/match-rules";

export default function RefereePage() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white" />}>
      <RefereeMatches />
    </Suspense>
  );
}

async function RefereeMatches() {
  await connection();
  const matches = await getRefereeMatches();
  const liveMatches = matches.filter((m) => isLiveMatchStatus(m.status));
  const upcomingMatches = matches.filter((m) => isUpcomingMatchStatus(m.status));
  const pendingMatches = matches.filter((m) => isSubmittedMatchStatus(m.status));
  const historyMatches = matches.filter((m) => isApprovedMatchStatus(m.status) || (!isLiveMatchStatus(m.status) && !isUpcomingMatchStatus(m.status) && !isSubmittedMatchStatus(m.status)));

  return (
    <div className="space-y-7">
      <div>
        <p className="text-xs font-bold tracking-[0.16em] text-emerald-800">PENUGASAN WASIT</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">Portal Pertandingan Wasit</h1>
        <p className="mt-1 text-sm text-slate-500">
          Kelola kejadian LIVE pertandingan yang ditugaskan. Setelah hasil akhir dikirim (1x), perubahan terkunci untuk Wasit.
        </p>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Sedang LIVE" value={liveMatches.length} tone="rose" />
        <StatCard label="Akan Datang" value={upcomingMatches.length} tone="sky" />
        <StatCard label="Menunggu Verifikasi" value={pendingMatches.length} tone="amber" />
        <StatCard label="Riwayat Selesai" value={historyMatches.length} tone="emerald" />
      </section>

      {matches.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Belum ada pertandingan yang ditugaskan kepada akun Wasit ini.
        </p>
      ) : (
        <>
          {liveMatches.length > 0 && <MatchSection matches={liveMatches} title="Sedang LIVE / Istirahat" highlight="rose" />}
          {upcomingMatches.length > 0 && <MatchSection matches={upcomingMatches} title="Pertandingan Akan Datang" highlight="slate" />}
          {pendingMatches.length > 0 && <MatchSection matches={pendingMatches} title="Menunggu Verifikasi Admin (Terkunci)" highlight="amber" />}
          {historyMatches.length > 0 && <MatchSection matches={historyMatches} title="Riwayat Pertandingan" highlight="slate" />}
        </>
      )}
    </div>
  );
}

type RefereeMatchItem = Awaited<ReturnType<typeof getRefereeMatches>>[number];

function MatchSection({
  title,
  matches,
  highlight,
}: {
  title: string;
  matches: RefereeMatchItem[];
  highlight: "rose" | "amber" | "slate";
}) {
  const borderStyle =
    highlight === "rose"
      ? "border-rose-200 hover:border-rose-400"
      : highlight === "amber"
        ? "border-amber-200 hover:border-amber-400"
        : "border-slate-200 hover:border-emerald-300";

  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold text-slate-900">{title} ({matches.length})</h2>
      <div className="space-y-3">
        {matches.map((match) => (
          <Link
            className={`block rounded-2xl border bg-white p-5 shadow-sm transition ${borderStyle}`}
            href={`/referee/matches/${match.id}`}
            key={match.id}
          >
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-emerald-800">
                  {match.competition.name} · {match.competition.ageCategory.name}
                  {match.code ? ` · ${match.code}` : ""}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <ClubLogo logoUrl={match.homeEntry.club.logoUrl} name={match.homeEntry.club.name} />
                  <span className="font-semibold text-slate-900">{match.homeEntry.club.name}</span>
                  <span className="text-xs font-bold text-slate-400">VS</span>
                  <span className="font-semibold text-slate-900">{match.awayEntry.club.name}</span>
                  <ClubLogo logoUrl={match.awayEntry.club.logoUrl} name={match.awayEntry.club.name} />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {formatDate(match.kickoffAt)}
                  {match.venue ? ` · ${match.venue}` : ""}
                  {match.refereeName ? ` · Petugas: ${match.refereeName}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-xl bg-[#0d2d22] px-3.5 py-2 text-lg font-black tabular-nums text-white">
                  {match.homeScore ?? "-"} : {match.awayScore ?? "-"}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  {matchStatusLabel(match.status)}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function StatCard({ label, value, tone }: { label: string; value: number; tone: "rose" | "sky" | "amber" | "emerald" }) {
  const styles = {
    rose: "border-rose-200 bg-rose-50/70 text-rose-950",
    sky: "border-sky-200 bg-sky-50/70 text-sky-950",
    amber: "border-amber-200 bg-amber-50/70 text-amber-950",
    emerald: "border-emerald-200 bg-emerald-50/70 text-emerald-950",
  };
  return (
    <div className={`rounded-2xl border p-4 ${styles[tone]}`}>
      <p className="text-xs font-semibold opacity-75">{label}</p>
      <p className="mt-1.5 text-2xl font-bold tabular-nums">{value}</p>
    </div>
  );
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(value);
}
