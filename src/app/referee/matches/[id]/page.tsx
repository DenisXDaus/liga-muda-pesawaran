import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import MatchLivePoll from "@/components/match-live-poll";
import { getRefereeMatchDetail } from "@/lib/dal/matches";
import { matchStatusLabel, shouldPollMatchStatus } from "@/lib/match-rules";
import RefereeLiveControls from "../_components/referee-live-controls";

export default function RefereeMatchDetailPage({ params }: PageProps<"/referee/matches/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}>
      <MatchDetail params={params} />
    </Suspense>
  );
}

async function MatchDetail({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const match = await getRefereeMatchDetail(id);
  if (!match) notFound();

  return (
    <div className="space-y-6">
      <Link className="text-sm font-semibold text-emerald-800 hover:underline" href="/referee">
        ← Pertandingan saya
      </Link>
      <MatchLivePoll enabled={shouldPollMatchStatus(match.status)} />
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-semibold text-emerald-800">
              {match.competition.name} · {match.competition.ageCategory.name}
              {match.code ? ` · ${match.code}` : ""}
            </p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">
              {match.homeEntry.club.name} vs {match.awayEntry.club.name}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              {formatDate(match.kickoffAt)}
              {match.venue ? ` · ${match.venue}` : ""}
              {match.refereeName ? ` · Petugas Wasit: ${match.refereeName}` : ""}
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
        <h2 className="text-lg font-semibold text-slate-900">Kontrol & pencatatan LIVE</h2>
        <div className="mt-4">
          <RefereeLiveControls
            awayClubId={match.awayEntry.club.id}
            awayClubName={match.awayEntry.club.name}
            events={match.events.map((event) => ({
              id: event.id,
              clubId: event.clubId,
              playerMatchId: event.playerMatchId,
              relatedPlayerMatchId: event.relatedPlayerMatchId,
              assistMatchPlayerId: event.assistMatchPlayerId,
              eventType: event.eventType,
              minute: event.minute,
              addedTime: event.addedTime,
              notes: event.notes,
              playerName: event.player?.competitionPlayer.playerProfile.fullName ?? null,
              assistName: event.assistPlayer?.competitionPlayer.playerProfile.fullName ?? null,
              relatedName: event.relatedPlayer?.competitionPlayer.playerProfile.fullName ?? null,
            }))}
            homeClubId={match.homeEntry.club.id}
            homeClubName={match.homeEntry.club.name}
            matchId={match.id}
            players={match.players.map((player) => ({
              id: player.id,
              isStarter: player.isStarter,
              isCaptain: player.isCaptain,
              competitionClubId: player.competitionClubId,
              jerseyNumberSnapshot: player.jerseyNumberSnapshot,
              positionSnapshot: player.positionSnapshot,
              competitionPlayer: {
                clubId: player.competitionPlayer.clubId,
                jerseyNumber: player.competitionPlayer.jerseyNumber,
                playerProfile: {
                  fullName: player.competitionPlayer.playerProfile.fullName,
                  jerseyNumber: player.competitionPlayer.playerProfile.jerseyNumber,
                  position: player.competitionPlayer.playerProfile.position,
                },
              },
            }))}
            resultSubmittedAt={match.resultSubmittedAt}
            status={match.status}
          />
        </div>
      </section>
    </div>
  );
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(value);
}
