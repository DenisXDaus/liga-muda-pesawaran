import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import MatchLivePoll from "@/components/match-live-poll";
import { getAdminMatchDetail } from "@/lib/dal/matches";
import {
  calculateMatchScore,
  isMatchLineupEditableForAdmin,
  isMatchScheduleEditable,
  matchStatusLabel,
  shouldPollMatchStatus,
} from "@/lib/match-rules";
import MatchAdminControls from "../_components/match-admin-controls";
import MatchLineupManager from "../_components/match-lineup-manager";
import MatchScheduleEditForm from "../_components/match-schedule-edit-form";

export default function AdminMatchDetailPage({ params }: PageProps<"/admin/matches/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}>
      <MatchDetail params={params} />
    </Suspense>
  );
}

async function MatchDetail({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const detail = await getAdminMatchDetail(id);
  if (!detail) notFound();

  const { match, referees, approvedClubs, homeEligiblePlayers, awayEligiblePlayers, auditHistory } = detail;
  const computedScore = calculateMatchScore(
    match.events.map((e) => ({ eventType: e.eventType, clubId: e.clubId })),
    match.homeEntry.club.id,
    match.awayEntry.club.id,
  );
  const submission = match.resultSubmissions[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link className="text-sm font-semibold text-emerald-800 hover:underline" href="/admin/matches">
          ← Jadwal pertandingan
        </Link>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <Link className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50" href={`/matches/${match.id}`}>
            Lihat halaman publik
          </Link>
          <Link className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50" href={`/standings/${match.competition.id}`}>
            Klasemen kompetisi
          </Link>
        </div>
      </div>

      <MatchLivePoll enabled={shouldPollMatchStatus(match.status)} />

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-semibold text-emerald-800">
              {match.competition.name} · {match.competition.ageCategory.name}
              {match.code ? ` · ${match.code}` : ""}
              {match.round ? ` · Putaran ${match.round} (Leg ${match.leg})` : ""}
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-slate-900">
              {match.homeEntry.club.name} vs {match.awayEntry.club.name}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              {formatDate(match.kickoffAt)}
              {match.venue ? ` · ${match.venue}` : ""}
              {match.refereeName
                ? ` · Petugas Wasit: ${match.refereeName}${match.referee ? ` (Akun: ${match.referee.fullName})` : ""}`
                : match.referee
                  ? ` · Wasit: ${match.referee.fullName}`
                  : " · Belum ada Wasit"}
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
            {matchStatusLabel(match.status)}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-4 border-y border-slate-100 py-6 text-center">
          <p className="font-semibold text-slate-900">{match.homeEntry.club.name}</p>
          <p className="rounded-xl bg-[#123d2e] px-5 py-3 text-2xl font-bold tabular-nums text-white">
            {match.homeScore ?? "-"} : {match.awayScore ?? "-"}
          </p>
          <p className="font-semibold text-slate-900">{match.awayEntry.club.name}</p>
        </div>

        {submission && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
            <p className="font-semibold text-slate-900">Catatan Submit Wasit (terkunci untuk Wasit)</p>
            <p className="mt-1">
              Dikirim oleh <span className="font-medium">{submission.submitter.fullName}</span> pada{" "}
              {formatDate(submission.submittedAt)} dengan skor awal{" "}
              <span className="font-bold">{submission.homeScore} : {submission.awayScore}</span>.
            </p>
            {submission.correctedAt && (
              <p className="mt-1 text-amber-900">
                Koreksi terakhir oleh <span className="font-medium">{submission.corrector?.fullName ?? "Admin"}</span>{" "}
                pada {formatDate(submission.correctedAt)} menjadi{" "}
                <span className="font-bold">
                  {submission.correctedHomeScore ?? match.homeScore} : {submission.correctedAwayScore ?? match.awayScore}
                </span>
                {submission.correctionReason ? ` — Alasan: ${submission.correctionReason}` : ""}
              </p>
            )}
          </div>
        )}

        <div className="mt-5">
          <MatchAdminControls
            awayClubId={match.awayEntry.club.id}
            awayClubName={match.awayEntry.club.name}
            awayScore={match.awayScore}
            computedAwayScore={computedScore.awayScore}
            computedHomeScore={computedScore.homeScore}
            events={match.events.map((e) => ({
              id: e.id,
              eventType: e.eventType,
              minute: e.minute,
              addedTime: e.addedTime,
              notes: e.notes,
              playerName: e.player?.competitionPlayer.playerProfile.fullName ?? null,
              assistName: e.assistPlayer?.competitionPlayer.playerProfile.fullName ?? null,
              relatedName: e.relatedPlayer?.competitionPlayer.playerProfile.fullName ?? null,
              recorderName: e.recorder?.fullName ?? null,
            }))}
            homeClubId={match.homeEntry.club.id}
            homeClubName={match.homeEntry.club.name}
            homeScore={match.homeScore}
            matchId={match.id}
            players={match.players.map((p) => ({
              id: p.id,
              clubId: p.competitionPlayer.clubId,
              fullName: p.competitionPlayer.playerProfile.fullName,
              jerseyNumber: p.competitionPlayer.jerseyNumber ?? p.competitionPlayer.playerProfile.jerseyNumber,
            }))}
            resultSubmittedAt={match.resultSubmittedAt}
            status={match.status}
          />
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Susunan pemain (Lineup)</h2>
          <p className="mt-1 text-xs text-slate-500">
            Hanya pemain berstatus Disetujui pada kompetisi yang dapat dimasukkan. Susunan pemain diperlukan agar Wasit dapat mencatat kejadian LIVE.
          </p>
        </div>
        <MatchLineupManager
          awayClubName={match.awayEntry.club.name}
          awayCompetitionClubId={match.awayCompetitionClubId}
          awayEligiblePlayers={awayEligiblePlayers}
          editable={isMatchLineupEditableForAdmin(match.status, match.resultSubmittedAt)}
          homeClubName={match.homeEntry.club.name}
          homeCompetitionClubId={match.homeCompetitionClubId}
          homeEligiblePlayers={homeEligiblePlayers}
          lineup={match.players}
          matchId={match.id}
        />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" id="edit-jadwal">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">Ubah jadwal & penugasan Wasit</h2>
        <MatchScheduleEditForm
          approvedClubs={approvedClubs}
          editable={isMatchScheduleEditable(match.status, match.resultSubmittedAt)}
          match={{
            id: match.id,
            code: match.code,
            competitionId: match.competitionId,
            homeCompetitionClubId: match.homeCompetitionClubId,
            awayCompetitionClubId: match.awayCompetitionClubId,
            kickoffAtIso: toJakartaDateTimeLocal(match.kickoffAt),
            venue: match.venue,
            round: match.round,
            leg: match.leg,
            refereeId: match.refereeId,
            refereeName: match.refereeName,
          }}
          referees={referees}
        />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold text-slate-900">Riwayat perubahan jadwal, hasil & koreksi</h2>
        {auditHistory.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-5 text-center text-xs text-slate-500">
            Belum ada riwayat perubahan tercatat.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 text-xs">
            {auditHistory.map((log) => (
              <li className="py-3" key={log.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{formatAuditAction(log.action)}</span>
                  <span className="text-slate-500">
                    {log.actor ? `${log.actor.fullName} (${log.actor.role})` : "Sistem"} · {formatDate(log.createdAt)}
                  </span>
                </div>
                {renderAuditSummary(log.afterData)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function toJakartaDateTimeLocal(value: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(value);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(value);
}

function formatAuditAction(action: string) {
  const map: Record<string, string> = {
    CREATE: "Jadwal dibuat",
    UPDATE_SCHEDULE: "Jadwal / Wasit diubah",
    UPDATE_STATUS: "Status pertandingan diubah",
    REFEREE_UPDATE_STATUS: "Status LIVE diubah oleh Wasit",
    SUBMIT_MATCH_RESULT: "Hasil akhir dikirim Wasit",
    APPROVE_RESULT: "Hasil resmi disetujui Admin",
    CORRECT_MATCH_RESULT: "Skor dikoreksi Admin",
    ADMIN_ADD_MATCH_EVENT: "Kejadian ditambahkan (koreksi Admin)",
    ADMIN_DELETE_MATCH_EVENT: "Kejadian dihapus (koreksi Admin)",
    POPULATE_MATCH_LINEUP: "Roster ditambahkan ke lineup",
  };
  return map[action] ?? action;
}

function renderAuditSummary(afterData: unknown) {
  if (!afterData || typeof afterData !== "object") return null;
  const data = afterData as Record<string, unknown>;
  const parts: string[] = [];
  if (typeof data.status === "string") parts.push(`Status: ${data.status}`);
  if (typeof data.homeScore === "number" && typeof data.awayScore === "number") {
    parts.push(`Skor: ${data.homeScore} : ${data.awayScore}`);
  }
  if (typeof data.venue === "string" && data.venue) parts.push(`Lokasi: ${data.venue}`);
  if (typeof data.correctionReason === "string" && data.correctionReason) {
    parts.push(`Alasan: ${data.correctionReason}`);
  }
  if (!parts.length) return null;
  return <p className="mt-1 text-slate-600">{parts.join(" · ")}</p>;
}
