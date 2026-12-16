import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import MatchLivePoll from "@/components/match-live-poll";
import { getCoachMatchDetail } from "@/lib/dal/matches";
import {
  formatMatchMinute,
  isMatchLineupEditableForCoach,
  matchEventLabel,
  matchStatusLabel,
  shouldPollMatchStatus,
} from "@/lib/match-rules";
import CoachLineupForm from "../_components/coach-lineup-form";

export default function CoachMatchDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}>
      <CoachMatchContent params={params} />
    </Suspense>
  );
}

async function CoachMatchContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const detail = await getCoachMatchDetail(id);
  if (!detail) notFound();

  const { match, coachCompetitionClubId, eligiblePlayers } = detail;
  const coachClubName =
    match.homeEntry.id === coachCompetitionClubId ? match.homeEntry.club.name : match.awayEntry.club.name;
  const ownLineup = match.players.filter((p) => p.competitionClubId === coachCompetitionClubId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link className="text-sm font-semibold text-emerald-800 hover:underline" href="/coach/matches">
          ← Pertandingan klub
        </Link>
        <div className="flex gap-2 text-xs font-semibold">
          <Link className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50" href={`/standings/${match.competition.id}`}>
            Klasemen
          </Link>
          <Link className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50" href={`/matches/${match.id}`}>
            Detail publik
          </Link>
        </div>
      </div>

      <MatchLivePoll enabled={shouldPollMatchStatus(match.status)} />

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-semibold text-emerald-800">
              {match.competition.name} · {match.competition.ageCategory.name}
            </p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">
              {match.homeEntry.club.name} vs {match.awayEntry.club.name}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              {formatDate(match.kickoffAt)}
              {match.venue ? ` · ${match.venue}` : ""}
              {match.referee ? ` · Wasit: ${match.referee.fullName}` : ""}
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
            {matchStatusLabel(match.status)}
          </span>
        </div>
        <p className="mt-5 text-center text-3xl font-bold tabular-nums text-slate-900">
          {match.homeScore ?? "-"} : {match.awayScore ?? "-"}
        </p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <CoachLineupForm
          clubName={coachClubName}
          editable={isMatchLineupEditableForCoach(match.status, match.resultSubmittedAt)}
          eligiblePlayers={eligiblePlayers}
          lineup={ownLineup}
          matchId={match.id}
        />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Timeline pertandingan</h2>
        {match.events.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">Belum ada kejadian pertandingan.</p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {match.events.map((event) => (
              <div className="grid gap-2 py-3 sm:grid-cols-[70px_1fr]" key={event.id}>
                <span className="font-bold text-emerald-800">{formatMatchMinute(event.minute, event.addedTime)}</span>
                <div>
                  <p className="text-sm font-semibold text-slate-800">{matchEventLabel(event.eventType)}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {event.player?.competitionPlayer.playerProfile.fullName ?? "Pemain"}
                    {event.assistPlayer ? ` · Assist: ${event.assistPlayer.competitionPlayer.playerProfile.fullName}` : ""}
                    {event.relatedPlayer ? ` ↔ Masuk: ${event.relatedPlayer.competitionPlayer.playerProfile.fullName}` : ""}
                    {event.notes ? ` · ${event.notes}` : ""}
                  </p>
                </div>
              </div>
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
