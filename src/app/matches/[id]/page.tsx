import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { UserRole } from "@/generated/prisma/enums";
import ClubLogo from "@/components/club-logo";
import MatchLivePoll from "@/components/match-live-poll";
import { getSession } from "@/lib/auth";
import { getPublicMatchDetail } from "@/lib/dal/matches";
import {
  formatMatchMinute,
  isApprovedMatchStatus,
  isLiveMatchStatus,
  matchEventLabel,
  matchStatusLabel,
  shouldPollMatchStatus,
  summarizeMatchEventStats,
} from "@/lib/match-rules";

export default function PublicMatchDetailPage({ params }: PageProps<"/matches/[id]">) {
  return (
    <Suspense fallback={<div className="mx-auto h-96 max-w-5xl animate-pulse rounded-2xl bg-slate-100" />}>
      <MatchDetail params={params} />
    </Suspense>
  );
}

async function MatchDetail({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const [match, session] = await Promise.all([getPublicMatchDetail(id), getSession()]);
  if (!match) notFound();

  const isAdmin = session?.user?.role === UserRole.ADMIN;
  const official = isApprovedMatchStatus(match.status);
  const isLive = isLiveMatchStatus(match.status);
  const homePlayers = match.players.filter((p) => p.competitionClubId === match.homeEntry.id);
  const awayPlayers = match.players.filter((p) => p.competitionClubId === match.awayEntry.id);
  const stats = summarizeMatchEventStats(
    match.events.map((e) => ({ eventType: e.eventType, clubId: e.clubId })),
    match.homeEntry.club.id,
    match.awayEntry.club.id,
  );

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link className="text-sm font-semibold text-sky-700 hover:underline" href="/matches">
          ← Semua jadwal & hasil
        </Link>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <Link className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50" href={`/standings/${match.competition.id}`}>
            Klasemen resmi
          </Link>
          <Link className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50" href={`/stats/${match.competition.id}`}>
            Top skor & statistik
          </Link>
          {isAdmin && (
            <Link className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-emerald-800 hover:bg-emerald-100" href={`/admin/matches/${match.id}`}>
              Kelola di Admin
            </Link>
          )}
        </div>
      </div>

      <MatchLivePoll enabled={shouldPollMatchStatus(match.status)} />

      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="text-center">
          <p className="text-xs font-bold tracking-[0.16em] text-sky-700">
            {match.competition.name} · {match.competition.ageCategory.name}
            {match.code ? ` · ${match.code}` : ""}
          </p>
          <p className="mt-2 text-sm text-slate-500">
            {match.competition.season.name}
            {match.round ? ` · Putaran ${match.round} (Leg ${match.leg})` : ""} · {formatDate(match.kickoffAt)}
            {match.venue ? ` · ${match.venue}` : ""}
          </p>
        </div>
        <div className="mt-7 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
          <div className="flex flex-col items-center gap-2">
            <ClubLogo logoUrl={match.homeEntry.club.logoUrl} name={match.homeEntry.club.name} />
            {isAdmin ? (
              <Link className="text-sm font-semibold text-slate-900 hover:text-sky-700 hover:underline sm:text-lg" href={`/admin/clubs/${match.homeEntry.club.id}`}>
                {match.homeEntry.club.name}
              </Link>
            ) : (
              <p className="text-sm font-semibold text-slate-900 sm:text-lg">{match.homeEntry.club.name}</p>
            )}
            <p className="text-[11px] text-slate-400">Kandang</p>
          </div>
          <div className="flex flex-col items-center gap-1.5">
            {isLive ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-0.5 text-[11px] font-bold tracking-wider text-white">
                <span className="size-1.5 animate-pulse rounded-full bg-white" />
                {match.status === "HALFTIME" ? "HT" : "LIVE"}
              </span>
            ) : official ? (
              <span className="rounded-full bg-emerald-600 px-3 py-0.5 text-[11px] font-bold tracking-wider text-white">
                FT
              </span>
            ) : null}
            <div className="rounded-2xl bg-[#08172c] px-5 py-4 text-2xl font-black tabular-nums text-white sm:px-8 sm:text-3xl">
              {match.homeScore ?? "-"} : {match.awayScore ?? "-"}
            </div>
          </div>
          <div className="flex flex-col items-center gap-2">
            <ClubLogo logoUrl={match.awayEntry.club.logoUrl} name={match.awayEntry.club.name} />
            {isAdmin ? (
              <Link className="text-sm font-semibold text-slate-900 hover:text-sky-700 hover:underline sm:text-lg" href={`/admin/clubs/${match.awayEntry.club.id}`}>
                {match.awayEntry.club.name}
              </Link>
            ) : (
              <p className="text-sm font-semibold text-slate-900 sm:text-lg">{match.awayEntry.club.name}</p>
            )}
            <p className="text-[11px] text-slate-400">Tandang</p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${isLive ? "bg-rose-50 text-rose-700" : official ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>
            {matchStatusLabel(match.status)}
          </span>
          {official && (
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              Hasil resmi
            </span>
          )}
          {(match.refereeName || match.referee) && (
            <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-800">
              Wasit: {match.refereeName ?? match.referee?.fullName}
              {match.refereeName && match.referee ? ` (${match.referee.fullName})` : ""}
            </span>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Timeline kejadian</h2>
        {match.events.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
            Belum ada timeline kejadian.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {match.events.map((event) => {
              const clubName =
                event.clubId === match.homeEntry.club.id
                  ? match.homeEntry.club.name
                  : event.clubId === match.awayEntry.club.id
                    ? match.awayEntry.club.name
                    : null;
              return (
                <div className="grid gap-2 py-3 sm:grid-cols-[76px_1fr]" key={event.id}>
                  <span className="font-bold tabular-nums text-sky-700">
                    {formatMatchMinute(event.minute, event.addedTime)}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      {matchEventLabel(event.eventType)}
                      {clubName ? <span className="ml-2 text-xs font-normal text-slate-500">{clubName}</span> : null}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {event.player?.competitionPlayer.playerProfile.fullName ?? "Pemain"}
                      {event.assistPlayer ? ` · Assist: ${event.assistPlayer.competitionPlayer.playerProfile.fullName}` : ""}
                      {event.relatedPlayer ? ` ↔ Masuk: ${event.relatedPlayer.competitionPlayer.playerProfile.fullName}` : ""}
                      {event.notes ? ` · ${event.notes}` : ""}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {match.events.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Ringkasan statistik pertandingan</h2>
          <p className="mt-1 text-xs text-slate-500">Dihitung langsung dari kejadian pertandingan yang tercatat.</p>
          <div className="mt-4 divide-y divide-slate-100 text-sm">
            {[
              ["Gol pemain", stats.home.goals, stats.away.goals],
              ["Gol penalti", stats.home.penaltiesScored, stats.away.penaltiesScored],
              ["Penalti gagal", stats.home.penaltiesMissed, stats.away.penaltiesMissed],
              ["Kartu kuning", stats.home.yellowCards, stats.away.yellowCards],
              ["Kartu merah", stats.home.redCards, stats.away.redCards],
              ["Pergantian pemain", stats.home.substitutions, stats.away.substitutions],
            ].map(([label, homeVal, awayVal]) => (
              <div className="grid grid-cols-[60px_1fr_60px] items-center py-2.5 text-center" key={String(label)}>
                <span className="font-bold tabular-nums text-slate-900">{homeVal}</span>
                <span className="text-xs font-medium text-slate-500">{label}</span>
                <span className="font-bold tabular-nums text-slate-900">{awayVal}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Susunan pemain</h2>
        {match.players.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
            Susunan pemain belum tersedia.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <LineupCard clubName={match.homeEntry.club.name} players={homePlayers} />
            <LineupCard clubName={match.awayEntry.club.name} players={awayPlayers} />
          </div>
        )}
      </section>
    </main>
  );
}

function LineupCard({
  clubName,
  players,
}: {
  clubName: string;
  players: Array<{
    id: string;
    isStarter: boolean;
    isCaptain: boolean;
    jerseyNumberSnapshot: number | null;
    positionSnapshot: string | null;
    competitionPlayer: {
      jerseyNumber: number | null;
      playerProfile: { fullName: string; position: string | null; jerseyNumber: number | null };
    };
  }>;
}) {
  const starters = players.filter((p) => p.isStarter);
  const subs = players.filter((p) => !p.isStarter);
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <h3 className="text-sm font-semibold text-slate-900">{clubName}</h3>
      {players.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">Belum ada daftar pemain.</p>
      ) : (
        <div className="mt-3 space-y-3 text-xs">
          {starters.length > 0 && (
            <div>
              <p className="font-semibold uppercase tracking-wide text-slate-500">Starter ({starters.length})</p>
              <ul className="mt-1.5 space-y-1">
                {starters.map((p) => {
                  const jersey =
                    p.jerseyNumberSnapshot ??
                    p.competitionPlayer.jerseyNumber ??
                    p.competitionPlayer.playerProfile.jerseyNumber;
                  const position = p.positionSnapshot ?? p.competitionPlayer.playerProfile.position;
                  return (
                    <li className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5" key={p.id}>
                      <span className="flex items-center gap-1.5 font-medium text-slate-800">
                        <span>
                          {jersey ? `#${jersey} ` : ""}
                          {p.competitionPlayer.playerProfile.fullName}
                        </span>
                        {p.isCaptain && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900" title="Kapten">
                            C
                          </span>
                        )}
                      </span>
                      <span className="text-slate-500">{position ?? ""}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {subs.length > 0 && (
            <div>
              <p className="font-semibold uppercase tracking-wide text-slate-500">Cadangan ({subs.length})</p>
              <ul className="mt-1.5 space-y-1">
                {subs.map((p) => {
                  const jersey =
                    p.jerseyNumberSnapshot ??
                    p.competitionPlayer.jerseyNumber ??
                    p.competitionPlayer.playerProfile.jerseyNumber;
                  const position = p.positionSnapshot ?? p.competitionPlayer.playerProfile.position;
                  return (
                    <li className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5" key={p.id}>
                      <span className="flex items-center gap-1.5 font-medium text-slate-800">
                        <span>
                          {jersey ? `#${jersey} ` : ""}
                          {p.competitionPlayer.playerProfile.fullName}
                        </span>
                        {p.isCaptain && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900" title="Kapten">
                            C
                          </span>
                        )}
                      </span>
                      <span className="text-slate-500">{position ?? ""}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(value);
}
