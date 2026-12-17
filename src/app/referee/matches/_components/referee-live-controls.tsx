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
  isCaptain: boolean;
  competitionClubId: string;
  jerseyNumberSnapshot: number | null;
  positionSnapshot: string | null;
  competitionPlayer: {
    clubId: string;
    jerseyNumber: number | null;
    playerProfile: { fullName: string; jerseyNumber: number | null; position: string | null };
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
  const [feedback, setFeedback] = useState<{ status: "success" | "error"; message: string } | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventType, setEventType] = useState<MatchEventType>(MatchEventType.GOAL);
  const [clubId, setClubId] = useState(homeClubId);
  const [playerMatchId, setPlayerMatchId] = useState("");
  const [relatedPlayerMatchId, setRelatedPlayerMatchId] = useState("");
  const [assistMatchPlayerId, setAssistMatchPlayerId] = useState("");
  const [minute, setMinute] = useState(1);
  const [addedTime, setAddedTime] = useState(0);
  const [notes, setNotes] = useState("");

  const submittedLocked =
    Boolean(resultSubmittedAt) ||
    status === MatchStatus.FINISHED ||
    status === MatchStatus.APPROVED ||
    status === MatchStatus.FINISHED_PENDING_REVIEW ||
    status === MatchStatus.PENDING_APPROVAL;
  const canRecordEvents = !submittedLocked && isLiveMatchStatus(status);
  const canStartLive = canRefereeChangeLiveStatus(status, MatchStatus.LIVE, resultSubmittedAt);
  const canSetHalftime = canRefereeChangeLiveStatus(status, MatchStatus.HALFTIME, resultSubmittedAt);
  const clubPlayers = players.filter((player) => player.competitionPlayer.clubId === clubId);
  const homeRoster = players.filter((p) => p.competitionPlayer.clubId === homeClubId);
  const awayRoster = players.filter((p) => p.competitionPlayer.clubId === awayClubId);

  function openNewEventModal(presetType: MatchEventType) {
    setEditingEventId(null);
    setEventType(presetType);
    setPlayerMatchId("");
    setRelatedPlayerMatchId("");
    setAssistMatchPlayerId("");
    setNotes("");
    setFeedback(null);
    setModalOpen(true);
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
    setFeedback(null);
    setModalOpen(true);
  }

  function saveEvent() {
    setFeedback(null);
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
      setFeedback(result);
      if (result.status === "success") {
        setModalOpen(false);
        setEditingEventId(null);
      }
    });
  }

  function handleDelete(eventId: string) {
    if (!window.confirm("Hapus kejadian ini dari timeline LIVE?")) return;
    setFeedback(null);
    startTransition(async () => {
      const result = await deleteMatchEventAction(matchId, eventId);
      setFeedback(result);
    });
  }

  function handleStatusChange(nextStatus: MatchStatus) {
    setFeedback(null);
    startTransition(async () => {
      const result = await setRefereeMatchStatusAction(matchId, nextStatus);
      setFeedback(result);
    });
  }

  function submitFinal() {
    if (
      !window.confirm(
        "Kirim hasil akhir satu kali? Setelah dikirim, seluruh skor dan kejadian terkunci untuk Wasit dan menunggu persetujuan Admin.",
      )
    ) {
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const result = await submitMatchResultAction(matchId);
      setFeedback(result);
    });
  }

  return (
    <div className="space-y-5">
      {submittedLocked && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status">
          Hasil akhir sudah dikirim dan dikunci untuk Wasit. Koreksi hanya dapat dilakukan oleh Admin dengan alasan tercatat.
        </p>
      )}

      {!submittedLocked && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
          {canStartLive && (
            <button
              className="min-h-11 rounded-xl bg-emerald-800 px-4 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
              disabled={pending}
              onClick={() => handleStatusChange(MatchStatus.LIVE)}
              type="button"
            >
              {status === MatchStatus.HALFTIME ? "Lanjut babak (LIVE)" : "Mulai pertandingan (LIVE)"}
            </button>
          )}
          {canSetHalftime && (
            <button
              className="min-h-11 rounded-xl border border-amber-300 bg-amber-50 px-4 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
              disabled={pending}
              onClick={() => handleStatusChange(MatchStatus.HALFTIME)}
              type="button"
            >
              Istirahat (Halftime)
            </button>
          )}
          {canRecordEvents && (
            <button
              className="ml-auto min-h-11 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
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
          Klik <strong>Mulai pertandingan (LIVE)</strong> untuk membuka tombol pencatatan kejadian LIVE.
        </p>
      )}

      {players.length === 0 && !submittedLocked && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Susunan pemain (lineup) masih kosong. Minta Admin atau Coach klub mengisi susunan pemain sebelum mencatat kejadian.
        </p>
      )}

      {canRecordEvents && (
        <div className="space-y-2">
          <p className="text-xs font-bold tracking-[0.14em] text-slate-500">TOMBOL CEPAT KEJADIAN LIVE</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {selectableMatchEventTypes.map((type) => (
              <button
                className="min-h-12 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition hover:border-emerald-400 hover:bg-emerald-50 disabled:opacity-50"
                disabled={pending || players.length === 0}
                key={type}
                onClick={() => openNewEventModal(type)}
                type="button"
              >
                + {matchEventLabel(type)}
              </button>
            ))}
          </div>
        </div>
      )}

      {feedback && (
        <p
          className={`rounded-xl border p-3 text-sm ${
            feedback.status === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
          role={feedback.status === "error" ? "alert" : "status"}
        >
          {feedback.message}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="text-base font-semibold text-slate-900">Timeline kejadian ({events.length})</h3>
          {events.length === 0 ? (
            <p className="mt-3 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
              Belum ada kejadian tercatat.
            </p>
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

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="text-base font-semibold text-slate-900">Susunan pemain</h3>
          <RosterPanel clubName={homeClubName} roster={homeRoster} />
          <RosterPanel clubName={awayClubName} roster={awayRoster} />
        </div>
      </div>

      {modalOpen && canRecordEvents && (
        <div aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs" role="dialog">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingEventId ? "Perbarui Kejadian LIVE" : `Catat ${matchEventLabel(eventType)}`}
              </h3>
              <button
                aria-label="Tutup modal kejadian"
                className="inline-flex size-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                onClick={() => setModalOpen(false)}
                type="button"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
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

              <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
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
                    const jersey =
                      player.jerseyNumberSnapshot ??
                      player.competitionPlayer.jerseyNumber ??
                      player.competitionPlayer.playerProfile.jerseyNumber;
                    return (
                      <option key={player.id} value={player.id}>
                        {jersey ? `#${jersey} · ` : ""}
                        {player.competitionPlayer.playerProfile.fullName}
                        {player.isCaptain ? " (C)" : ""}
                      </option>
                    );
                  })}
                </select>
              </label>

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
                Tambahan waktu (Injury)
                <input
                  className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  disabled={pending}
                  min={0}
                  onChange={(event) => setAddedTime(Number(event.target.value))}
                  type="number"
                  value={addedTime}
                />
              </label>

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

              <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                Catatan (opsional)
                <textarea
                  className="mt-1 min-h-16 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  disabled={pending}
                  maxLength={1000}
                  onChange={(event) => setNotes(event.target.value)}
                  value={notes}
                />
              </label>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                onClick={() => setModalOpen(false)}
                type="button"
              >
                Batal
              </button>
              <button
                className="min-h-11 rounded-xl bg-[#0d2d22] px-5 text-sm font-semibold text-white hover:bg-emerald-950 disabled:opacity-50"
                disabled={pending || !playerMatchId}
                onClick={saveEvent}
                type="button"
              >
                {pending ? "Menyimpan..." : editingEventId ? "Simpan perubahan" : "Catat kejadian"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RosterPanel({ clubName, roster }: { clubName: string; roster: RosterPlayer[] }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
      <p className="text-xs font-semibold text-slate-900">{clubName} ({roster.length})</p>
      {roster.length === 0 ? (
        <p className="mt-1 text-[11px] text-slate-500">Belum ada pemain di lineup.</p>
      ) : (
        <ul className="mt-2 space-y-1 text-[11px] text-slate-700">
          {roster.map((p) => {
            const jersey = p.jerseyNumberSnapshot ?? p.competitionPlayer.jerseyNumber ?? p.competitionPlayer.playerProfile.jerseyNumber;
            return (
              <li className="flex items-center justify-between gap-2" key={p.id}>
                <span className="truncate">
                  {jersey ? `#${jersey} ` : ""}
                  {p.competitionPlayer.playerProfile.fullName}
                  {p.isCaptain ? " (C)" : ""}
                </span>
                <span className="shrink-0 text-[10px] text-slate-400">
                  {p.isStarter ? "XI" : "Sub"}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
