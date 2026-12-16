"use client";

import { useState, useTransition } from "react";
import { MatchEventType, MatchStatus } from "@/generated/prisma/enums";
import {
  canRefereeChangeLiveStatus,
  formatMatchMinute,
  isLiveMatchStatus,
  matchEventLabel,
  selectableMatchEventTypes,
  supportsAssistEventType,
} from "@/lib/match-rules";
import {
  addMatchEventAction,
  deleteMatchEventAction,
  setRefereeMatchStatusAction,
  submitMatchResultAction,
  updateMatchEventAction,
} from "../actions";

type RosterPlayer = {
  id: string;
  isStarter: boolean;
  competitionClubId: string;
  competitionPlayer: {
    clubId: string;
    jerseyNumber: number | null;
    playerProfile: { fullName: string; jerseyNumber: number | null };
  };
};

type TimelineEvent = {
  id: string;
  clubId: string | null;
  playerMatchId: string | null;
  relatedPlayerMatchId: string | null;
  assistMatchPlayerId: string | null;
  eventType: MatchEventType;
  minute: number;
  addedTime: number;
  notes: string | null;
  playerName: string | null;
  assistName: string | null;
  relatedName: string | null;
};

export default function RefereeLiveControls({
  matchId,
  status,
  resultSubmittedAt,
  players,
  events,
  homeClubId,
  awayClubId,
  homeClubName,
  awayClubName,
}: {
  matchId: string;
  status: MatchStatus;
  resultSubmittedAt: Date | null;
  players: RosterPlayer[];
  events: TimelineEvent[];
  homeClubId: string;
  awayClubId: string;
  homeClubName: string;
  awayClubName: string;
}) {
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState("");
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventType, setEventType] = useState<MatchEventType>(MatchEventType.GOAL);
  const [clubId, setClubId] = useState(homeClubId);
  const [playerMatchId, setPlayerMatchId] = useState("");
  const [relatedPlayerMatchId, setRelatedPlayerMatchId] = useState("");
  const [assistMatchPlayerId, setAssistMatchPlayerId] = useState("");
  const [minute, setMinute] = useState(1);
  const [addedTime, setAddedTime] = useState(0);
  const [notes, setNotes] = useState("");

  const submittedLocked = Boolean(resultSubmittedAt) || status === MatchStatus.FINISHED || status === MatchStatus.APPROVED || status === MatchStatus.FINISHED_PENDING_REVIEW || status === MatchStatus.PENDING_APPROVAL;
  const canRecordEvents = !submittedLocked && isLiveMatchStatus(status);
  const canStartLive = canRefereeChangeLiveStatus(status, MatchStatus.LIVE, resultSubmittedAt);
  const canSetHalftime = canRefereeChangeLiveStatus(status, MatchStatus.HALFTIME, resultSubmittedAt);
  const clubPlayers = players.filter((player) => player.competitionPlayer.clubId === clubId);

  function resetForm() {
    setEditingEventId(null);
    setEventType(MatchEventType.GOAL);
    setPlayerMatchId("");
    setRelatedPlayerMatchId("");
    setAssistMatchPlayerId("");
    setNotes("");
  }

  function startEdit(event: TimelineEvent) {
    setEditingEventId(event.id);
    setEventType(event.eventType === MatchEventType.PENALTY_GOAL ? MatchEventType.PENALTY_SCORED : event.eventType);
    setClubId(event.clubId || homeClubId);
    setPlayerMatchId(event.playerMatchId ?? "");
    setRelatedPlayerMatchId(event.relatedPlayerMatchId ?? "");
    setAssistMatchPlayerId(event.assistMatchPlayerId ?? "");
    setMinute(event.minute);
    setAddedTime(event.addedTime);
    setNotes(event.notes ?? "");
    setFeedback("");
  }

  function saveEvent() {
    setFeedback("");
    const payload = {
      eventType,
      clubId,
      playerMatchId,
      relatedPlayerMatchId: eventType === MatchEventType.SUBSTITUTION ? relatedPlayerMatchId || null : null,
      assistMatchPlayerId: supportsAssistEventType(eventType) ? assistMatchPlayerId || null : null,
      minute,
      addedTime,
      notes: notes.trim() || null,
    };
    startTransition(async () => {
      const result = editingEventId
        ? await updateMatchEventAction(matchId, editingEventId, payload)
        : await addMatchEventAction(matchId, payload);
      setFeedback(result.message);
      if (result.status === "success") resetForm();
    });
  }

  function handleDelete(eventId: string) {
    if (!window.confirm("Hapus kejadian ini dari timeline LIVE?")) return;
    setFeedback("");
    startTransition(async () => {
      const result = await deleteMatchEventAction(matchId, eventId);
      setFeedback(result.message);
      if (result.status === "success" && editingEventId === eventId) resetForm();
    });
  }

  function handleStatusChange(nextStatus: MatchStatus) {
    setFeedback("");
    startTransition(async () => {
      const result = await setRefereeMatchStatusAction(matchId, nextStatus);
      setFeedback(result.message);
    });
  }

  function submitFinal() {
    if (!window.confirm("Kirim hasil akhir satu kali? Setelah dikirim, seluruh skor dan kejadian terkunci untuk Wasit dan menunggu persetujuan Admin.")) return;
    setFeedback("");
    startTransition(async () => {
      const result = await submitMatchResultAction(matchId);
      setFeedback(result.message);
    });
  }

  return (
    <div className="space-y-5">
      {submittedLocked && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status">
          Hasil akhir sudah dikirim dan dikunci untuk Wasit. Perubahan hanya dapat dilakukan oleh Admin melalui prosedur koreksi.
        </p>
      )}

      {!submittedLocked && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <span className="text-xs font-semibold text-slate-600">Kontrol status pertandingan:</span>
          {canStartLive && (
            <button
              className="min-h-10 rounded-xl bg-emerald-800 px-3.5 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
              disabled={pending}
              onClick={() => handleStatusChange(MatchStatus.LIVE)}
              type="button"
            >
              {status === MatchStatus.HALFTIME ? "Lanjut babak (LIVE)" : "Mulai pertandingan (LIVE)"}
            </button>
          )}
          {canSetHalftime && (
            <button
              className="min-h-10 rounded-xl border border-amber-300 bg-amber-50 px-3.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
              disabled={pending}
              onClick={() => handleStatusChange(MatchStatus.HALFTIME)}
              type="button"
            >
              Istirahat (Halftime)
            </button>
          )}
          {canRecordEvents && (
            <button
              className="ml-auto min-h-10 rounded-xl border border-emerald-700 bg-white px-4 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50"
              disabled={pending}
              onClick={submitFinal}
              type="button"
            >
              Kirim hasil akhir (1x)
            </button>
          )}
        </div>
      )}

      {!submittedLocked && !canRecordEvents && (
        <p className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
          Klik <strong>Mulai pertandingan (LIVE)</strong> terlebih dahulu untuk membuka pencatatan kejadian LIVE.
        </p>
      )}

      {players.length === 0 && !submittedLocked && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Susunan pemain (lineup) pertandingan ini masih kosong. Minta Admin atau Coach klub mengisi susunan pemain terlebih dahulu agar nama pemain muncul di formulir kejadian.
        </p>
      )}

      {canRecordEvents && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              {editingEventId ? "Perbarui kejadian LIVE" : "Catat kejadian LIVE baru"}
            </h3>
            {editingEventId && (
              <button
                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                onClick={resetForm}
                type="button"
              >
                Batal edit
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="text-xs font-semibold text-slate-700">
              Jenis kejadian
              <select
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                disabled={pending}
                onChange={(event) => {
                  const nextType = event.target.value as MatchEventType;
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
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                disabled={pending}
                onChange={(event) => {
                  setClubId(event.target.value);
                  setPlayerMatchId("");
                  setAssistMatchPlayerId("");
                  setRelatedPlayerMatchId("");
                }}
                value={clubId}
              >
                <option value={homeClubId}>{homeClubName} (Kandang)</option>
                <option value={awayClubId}>{awayClubName} (Tandang)</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-700">
              {eventType === MatchEventType.SUBSTITUTION ? "Pemain keluar" : "Pemain utama"}
              <select
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                disabled={pending}
                onChange={(event) => setPlayerMatchId(event.target.value)}
                required
                value={playerMatchId}
              >
                <option value="">Pilih pemain</option>
                {clubPlayers.map((player) => {
                  const jersey = player.competitionPlayer.jerseyNumber ?? player.competitionPlayer.playerProfile.jerseyNumber;
                  return (
                    <option key={player.id} value={player.id}>
                      {player.competitionPlayer.playerProfile.fullName}
                      {jersey ? ` · #${jersey}` : ""}
                    </option>
                  );
                })}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs font-semibold text-slate-700">
                Menit
                <input
                  className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  disabled={pending}
                  min={0}
                  onChange={(event) => setMinute(Number(event.target.value))}
                  type="number"
                  value={minute}
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Injury
                <input
                  className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  disabled={pending}
                  min={0}
                  onChange={(event) => setAddedTime(Number(event.target.value))}
                  type="number"
                  value={addedTime}
                />
              </label>
            </div>
            {eventType === MatchEventType.SUBSTITUTION && (
              <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                Pemain masuk
                <select
                  className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  disabled={pending}
                  onChange={(event) => setRelatedPlayerMatchId(event.target.value)}
                  value={relatedPlayerMatchId}
                >
                  <option value="">Pilih pemain masuk</option>
                  {clubPlayers
                    .filter((player) => player.id !== playerMatchId)
                    .map((player) => (
                      <option key={player.id} value={player.id}>
                        {player.competitionPlayer.playerProfile.fullName}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {supportsAssistEventType(eventType) && (
              <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                Assist (opsional)
                <select
                  className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  disabled={pending}
                  onChange={(event) => setAssistMatchPlayerId(event.target.value)}
                  value={assistMatchPlayerId}
                >
                  <option value="">Tidak ada assist</option>
                  {clubPlayers
                    .filter((player) => player.id !== playerMatchId)
                    .map((player) => (
                      <option key={player.id} value={player.id}>
                        {player.competitionPlayer.playerProfile.fullName}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <label className="text-xs font-semibold text-slate-700 sm:col-span-2 xl:col-span-4">
              Catatan
              <textarea
                className="mt-1 min-h-16 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                disabled={pending}
                maxLength={1000}
                onChange={(event) => setNotes(event.target.value)}
                value={notes}
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              className="min-h-11 rounded-xl bg-[#123d2e] px-5 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
              disabled={pending || !playerMatchId}
              onClick={saveEvent}
              type="button"
            >
              {pending ? "Menyimpan..." : editingEventId ? "Simpan perubahan kejadian" : "Catat kejadian"}
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700" role="status">
          {feedback}
        </p>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-base font-semibold text-slate-900">Timeline kejadian ({events.length})</h3>
        {events.length === 0 ? (
          <p className="mt-3 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">Belum ada kejadian tercatat.</p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {events.map((event) => (
              <div className="flex flex-wrap items-center justify-between gap-3 py-3" key={event.id}>
                <div className="flex items-start gap-3">
                  <span className="min-w-12 font-bold tabular-nums text-emerald-800">
                    {formatMatchMinute(event.minute, event.addedTime)}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {matchEventLabel(event.eventType)}
                      <span className="ml-2 text-xs font-normal text-slate-500">
                        {event.clubId === homeClubId ? homeClubName : event.clubId === awayClubId ? awayClubName : ""}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {event.playerName ?? "Pemain"}
                      {event.assistName ? ` · Assist: ${event.assistName}` : ""}
                      {event.relatedName ? ` ↔ Masuk: ${event.relatedName}` : ""}
                      {event.notes ? ` · ${event.notes}` : ""}
                    </p>
                  </div>
                </div>
                {canRecordEvents && (
                  <div className="flex items-center gap-2">
                    <button
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      disabled={pending}
                      onClick={() => startEdit(event)}
                      type="button"
                    >
                      Edit
                    </button>
                    <button
                      className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      disabled={pending}
                      onClick={() => handleDelete(event.id)}
                      type="button"
                    >
                      Hapus
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
