"use client";

import { useState, useTransition } from "react";
import { MatchEventType, MatchStatus } from "@/generated/prisma/enums";
import {
  formatMatchMinute,
  isApprovedMatchStatus,
  isSubmittedMatchStatus,
  matchEventLabel,
  selectableMatchEventTypes,
  supportsAssistEventType,
} from "@/lib/match-rules";
import {
  adminAddMatchEventAction,
  adminDeleteMatchEventAction,
  approveMatchResultAction,
  correctMatchResultAction,
  setMatchStatusAction,
} from "../actions";

type AdminRosterPlayer = {
  id: string;
  clubId: string;
  fullName: string;
  jerseyNumber: number | null;
};

type AdminTimelineEvent = {
  id: string;
  eventType: MatchEventType;
  minute: number;
  addedTime: number;
  notes: string | null;
  playerName: string | null;
  assistName: string | null;
  relatedName: string | null;
  recorderName: string | null;
};

export default function MatchAdminControls({
  matchId,
  status,
  homeScore,
  awayScore,
  computedHomeScore,
  computedAwayScore,
  homeClubId,
  awayClubId,
  homeClubName,
  awayClubName,
  resultSubmittedAt,
  players,
  events,
}: {
  matchId: string;
  status: MatchStatus;
  homeScore: number | null;
  awayScore: number | null;
  computedHomeScore: number;
  computedAwayScore: number;
  homeClubId: string;
  awayClubId: string;
  homeClubName: string;
  awayClubName: string;
  resultSubmittedAt: Date | null;
  players: AdminRosterPlayer[];
  events: AdminTimelineEvent[];
}) {
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState("");
  const [scoreReason, setScoreReason] = useState("");
  const [home, setHome] = useState(homeScore ?? 0);
  const [away, setAway] = useState(awayScore ?? 0);

  // Admin event correction form
  const [eventType, setEventType] = useState<MatchEventType>(MatchEventType.GOAL);
  const [clubId, setClubId] = useState(homeClubId);
  const [playerMatchId, setPlayerMatchId] = useState("");
  const [relatedPlayerMatchId, setRelatedPlayerMatchId] = useState("");
  const [assistMatchPlayerId, setAssistMatchPlayerId] = useState("");
  const [minute, setMinute] = useState(1);
  const [addedTime, setAddedTime] = useState(0);
  const [notes, setNotes] = useState("");
  const [eventReason, setEventReason] = useState("");

  const lockedStatus = Boolean(resultSubmittedAt) || isSubmittedMatchStatus(status) || isApprovedMatchStatus(status);
  const canReviewOrCorrect = Boolean(resultSubmittedAt) || isSubmittedMatchStatus(status) || isApprovedMatchStatus(status);
  const scoreMismatch =
    homeScore !== null &&
    awayScore !== null &&
    (homeScore !== computedHomeScore || awayScore !== computedAwayScore);

  const clubPlayers = players.filter((p) => p.clubId === clubId);

  function run(action: () => Promise<{ status: "success" | "error"; message: string }>, onSuccess?: () => void) {
    setFeedback("");
    startTransition(async () => {
      const result = await action();
      setFeedback(result.message);
      if (result.status === "success") onSuccess?.();
    });
  }

  function handleDeleteEvent(eventId: string) {
    const reason = window.prompt("Masukkan alasan koreksi Admin untuk menghapus kejadian ini (minimal 3 karakter):");
    if (!reason) return;
    run(() => adminDeleteMatchEventAction(matchId, eventId, reason));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button
          className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          disabled={pending || lockedStatus}
          onClick={() => run(() => setMatchStatusAction(matchId, MatchStatus.LIVE))}
          type="button"
        >
          Mulai LIVE
        </button>
        <button
          className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          disabled={pending || lockedStatus}
          onClick={() => run(() => setMatchStatusAction(matchId, MatchStatus.HALFTIME))}
          type="button"
        >
          Istirahat
        </button>
        <button
          className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          disabled={pending || lockedStatus}
          onClick={() => run(() => setMatchStatusAction(matchId, MatchStatus.POSTPONED))}
          type="button"
        >
          Tunda
        </button>
        <button
          className="min-h-10 rounded-xl border border-rose-200 px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
          disabled={pending || lockedStatus}
          onClick={() => run(() => setMatchStatusAction(matchId, MatchStatus.CANCELLED))}
          type="button"
        >
          Batalkan
        </button>
        {isSubmittedMatchStatus(status) && (
          <button
            className="min-h-10 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
            disabled={pending}
            onClick={() => run(() => approveMatchResultAction(matchId))}
            type="button"
          >
            Setujui hasil resmi
          </button>
        )}
      </div>

      {scoreMismatch && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-950" role="alert">
          Perhatian: Skor tersimpan ({homeScore} : {awayScore}) berbeda dari kalkulasi gol timeline ({computedHomeScore} : {computedAwayScore}). Gunakan koreksi kejadian di bawah agar skor, timeline, dan top skor tetap sinkron.
        </p>
      )}

      {canReviewOrCorrect && (
        <div className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <div>
            <h3 className="text-sm font-semibold text-amber-950">Koreksi skor langsung oleh Admin</h3>
            <p className="mt-1 text-xs text-amber-900/80">
              Wajib menyertakan alasan. Setiap perubahan tercatat dalam audit log dan langsung memperbarui klasemen resmi.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-[90px_90px_1fr_auto] sm:items-end">
            <label className="text-xs font-semibold text-slate-700">
              Skor {homeClubName}
              <input
                className="mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3"
                min={0}
                onChange={(event) => setHome(Number(event.target.value))}
                type="number"
                value={home}
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Skor {awayClubName}
              <input
                className="mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3"
                min={0}
                onChange={(event) => setAway(Number(event.target.value))}
                type="number"
                value={away}
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Alasan koreksi (wajib)
              <input
                className="mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3"
                maxLength={2000}
                onChange={(event) => setScoreReason(event.target.value)}
                placeholder="Contoh: Penyesuaian skor sesuai berita acara wasit"
                value={scoreReason}
              />
            </label>
            <button
              className="min-h-10 rounded-lg bg-amber-800 px-4 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-50"
              disabled={pending || scoreReason.trim().length < 3}
              onClick={() => run(() => correctMatchResultAction(matchId, home, away, scoreReason), () => setScoreReason(""))}
              type="button"
            >
              Simpan koreksi skor
            </button>
          </div>
        </div>
      )}

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Koreksi kejadian pertandingan (Admin)</h3>
          <p className="mt-1 text-xs text-slate-500">
            Menambah atau menghapus kejadian otomatis menghitung ulang skor pertandingan dan klasemen resmi (bila sudah disetujui) serta mencatat alasan di audit log.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="text-xs font-semibold text-slate-700">
            Jenis kejadian
            <select
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              disabled={pending}
              onChange={(e) => {
                const nextType = e.target.value as MatchEventType;
                setEventType(nextType);
                if (!supportsAssistEventType(nextType)) setAssistMatchPlayerId("");
                if (nextType !== MatchEventType.SUBSTITUTION) setRelatedPlayerMatchId("");
              }}
              value={eventType}
            >
              {selectableMatchEventTypes.map((type) => (
                <option key={type} value={type}>{matchEventLabel(type)}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Klub
            <select
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              disabled={pending}
              onChange={(e) => {
                setClubId(e.target.value);
                setPlayerMatchId("");
                setAssistMatchPlayerId("");
                setRelatedPlayerMatchId("");
              }}
              value={clubId}
            >
              <option value={homeClubId}>{homeClubName}</option>
              <option value={awayClubId}>{awayClubName}</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Pemain utama
            <select
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              disabled={pending}
              onChange={(e) => setPlayerMatchId(e.target.value)}
              value={playerMatchId}
            >
              <option value="">Pilih pemain</option>
              {clubPlayers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}{p.jerseyNumber ? ` · #${p.jerseyNumber}` : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-semibold text-slate-700">
              Menit
              <input
                className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                min={0}
                onChange={(e) => setMinute(Number(e.target.value))}
                type="number"
                value={minute}
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Injury
              <input
                className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                min={0}
                onChange={(e) => setAddedTime(Number(e.target.value))}
                type="number"
                value={addedTime}
              />
            </label>
          </div>
          {eventType === MatchEventType.SUBSTITUTION && (
            <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
              Pemain masuk (pengganti)
              <select
                className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                disabled={pending}
                onChange={(e) => setRelatedPlayerMatchId(e.target.value)}
                value={relatedPlayerMatchId}
              >
                <option value="">Pilih pemain masuk</option>
                {clubPlayers.filter((p) => p.id !== playerMatchId).map((p) => (
                  <option key={p.id} value={p.id}>{p.fullName}</option>
                ))}
              </select>
            </label>
          )}
          {supportsAssistEventType(eventType) && (
            <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
              Assist (opsional)
              <select
                className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                disabled={pending}
                onChange={(e) => setAssistMatchPlayerId(e.target.value)}
                value={assistMatchPlayerId}
              >
                <option value="">Tidak ada assist</option>
                {clubPlayers.filter((p) => p.id !== playerMatchId).map((p) => (
                  <option key={p.id} value={p.id}>{p.fullName}</option>
                ))}
              </select>
            </label>
          )}
          <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
            Catatan kejadian (opsional)
            <input
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              maxLength={1000}
              onChange={(e) => setNotes(e.target.value)}
              value={notes}
            />
          </label>
          <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
            Alasan koreksi Admin (wajib)
            <input
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              maxLength={1000}
              onChange={(e) => setEventReason(e.target.value)}
              placeholder="Wajib diisi, misal: koreksi pencetak gol laporan resmi"
              value={eventReason}
            />
          </label>
        </div>

        <button
          className="min-h-10 rounded-xl bg-[#123d2e] px-4 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
          disabled={pending || !playerMatchId || eventReason.trim().length < 3}
          onClick={() =>
            run(
              () =>
                adminAddMatchEventAction(
                  matchId,
                  {
                    eventType,
                    clubId,
                    playerMatchId,
                    relatedPlayerMatchId: eventType === MatchEventType.SUBSTITUTION ? relatedPlayerMatchId || null : null,
                    assistMatchPlayerId: supportsAssistEventType(eventType) ? assistMatchPlayerId || null : null,
                    minute,
                    addedTime,
                    notes: notes.trim() || null,
                  },
                  eventReason,
                ),
              () => {
                setNotes("");
                setEventReason("");
              },
            )
          }
          type="button"
        >
          Tambah kejadian koreksi Admin
        </button>

        {events.length > 0 && (
          <div className="divide-y divide-slate-200/70 rounded-xl border border-slate-200 bg-white">
            {events.map((event) => (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs" key={event.id}>
                <div>
                  <span className="font-bold text-emerald-800">{formatMatchMinute(event.minute, event.addedTime)}</span>{" "}
                  <span className="font-semibold text-slate-900">{matchEventLabel(event.eventType)}</span>{" "}
                  <span className="text-slate-600">
                    · {event.playerName ?? "Pemain"}
                    {event.assistName ? ` (Assist: ${event.assistName})` : ""}
                    {event.relatedName ? ` ↔ ${event.relatedName}` : ""}
                    {event.notes ? ` · ${event.notes}` : ""}
                    {event.recorderName ? ` · dicatat oleh ${event.recorderName}` : ""}
                  </span>
                </div>
                <button
                  className="rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                  disabled={pending}
                  onClick={() => handleDeleteEvent(event.id)}
                  type="button"
                >
                  Hapus (koreksi)
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {feedback && (
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700" role="status">
          {feedback}
        </p>
      )}
    </div>
  );
}
