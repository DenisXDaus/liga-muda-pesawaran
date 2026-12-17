"use client";

import { useState, useTransition } from "react";
import {
  populateMatchLineupFromRosterAction,
  removeMatchLineupPlayerAction,
  setMatchLineupAction,
} from "../actions";

export type EligibleRosterPlayer = {
  id: string;
  competitionClubId: string;
  jerseyNumber: number | null;
  playerProfile: {
    id: string;
    fullName: string;
    position: string | null;
    jerseyNumber: number | null;
  };
};

export type LineupEntry = {
  id: string;
  competitionPlayerId: string;
  competitionClubId: string;
  isStarter: boolean;
  isCaptain: boolean;
  appeared: boolean;
  jerseyNumberSnapshot: number | null;
  positionSnapshot: string | null;
  competitionPlayer: {
    jerseyNumber: number | null;
    playerProfile: {
      fullName: string;
      position: string | null;
      jerseyNumber: number | null;
    };
  };
};

export default function MatchLineupManager({
  matchId,
  homeClubName,
  awayClubName,
  homeCompetitionClubId,
  awayCompetitionClubId,
  homeEligiblePlayers,
  awayEligiblePlayers,
  lineup,
  editable,
}: {
  matchId: string;
  homeClubName: string;
  awayClubName: string;
  homeCompetitionClubId: string;
  awayCompetitionClubId: string;
  homeEligiblePlayers: EligibleRosterPlayer[];
  awayEligiblePlayers: EligibleRosterPlayer[];
  lineup: LineupEntry[];
  editable: boolean;
}) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <ClubLineupColumn
        clubName={`${homeClubName} (Kandang)`}
        competitionClubId={homeCompetitionClubId}
        editable={editable}
        eligiblePlayers={homeEligiblePlayers}
        lineup={lineup.filter((p) => p.competitionClubId === homeCompetitionClubId)}
        matchId={matchId}
      />
      <ClubLineupColumn
        clubName={`${awayClubName} (Tandang)`}
        competitionClubId={awayCompetitionClubId}
        editable={editable}
        eligiblePlayers={awayEligiblePlayers}
        lineup={lineup.filter((p) => p.competitionClubId === awayCompetitionClubId)}
        matchId={matchId}
      />
    </div>
  );
}

function ClubLineupColumn({
  matchId,
  clubName,
  competitionClubId,
  eligiblePlayers,
  lineup,
  editable,
}: {
  matchId: string;
  clubName: string;
  competitionClubId: string;
  eligiblePlayers: EligibleRosterPlayer[];
  lineup: LineupEntry[];
  editable: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState("");
  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [isStarter, setIsStarter] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editJersey, setEditJersey] = useState("");
  const [editPosition, setEditPosition] = useState("");

  const inLineupIds = new Set(lineup.map((item) => item.competitionPlayerId));
  const availableToAdd = eligiblePlayers.filter((p) => !inLineupIds.has(p.id));

  function run(action: () => Promise<{ status: "success" | "error"; message: string }>, onSuccess?: () => void) {
    setFeedback("");
    startTransition(async () => {
      const result = await action();
      setFeedback(result.message);
      if (result.status === "success") onSuccess?.();
    });
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-slate-900">{clubName}</h3>
          <p className="text-xs text-slate-500">
            {lineup.length} pemain di daftar pertandingan · {eligiblePlayers.length} pemain resmi kompetisi
          </p>
        </div>
        {editable && availableToAdd.length > 0 && (
          <button
            className="min-h-9 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
            disabled={pending}
            onClick={() => run(() => populateMatchLineupFromRosterAction(matchId, competitionClubId))}
            type="button"
          >
            + Masukkan semua roster ({availableToAdd.length})
          </button>
        )}
      </div>

      {editable && availableToAdd.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select
            aria-label={`Tambah pemain ${clubName}`}
            className="min-h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs"
            disabled={pending}
            onChange={(e) => setSelectedPlayerId(e.target.value)}
            value={selectedPlayerId}
          >
            <option value="">Pilih pemain resmi untuk ditambahkan...</option>
            {availableToAdd.map((player) => {
              const jersey = player.jerseyNumber ?? player.playerProfile.jerseyNumber;
              return (
                <option key={player.id} value={player.id}>
                  {player.playerProfile.fullName}
                  {jersey ? ` · #${jersey}` : ""}
                  {player.playerProfile.position ? ` (${player.playerProfile.position})` : ""}
                </option>
              );
            })}
          </select>
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <input
              checked={isStarter}
              onChange={(e) => setIsStarter(e.target.checked)}
              type="checkbox"
            />
            Starter
          </label>
          <button
            className="min-h-10 rounded-xl bg-[#123d2e] px-3 text-xs font-semibold text-white disabled:opacity-50"
            disabled={pending || !selectedPlayerId}
            onClick={() =>
              run(
                () => setMatchLineupAction(matchId, selectedPlayerId, competitionClubId, isStarter, true),
                () => setSelectedPlayerId(""),
              )
            }
            type="button"
          >
            Tambah
          </button>
        </div>
      )}

      {feedback && (
        <p className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700" role="status">
          {feedback}
        </p>
      )}

      {lineup.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-white p-5 text-center text-xs text-slate-500">
          {eligiblePlayers.length === 0
            ? "Belum ada pemain yang disetujui Admin untuk klub ini pada kompetisi."
            : "Susunan pemain belum diisi. Tambahkan pemain agar Wasit dapat mencatat kejadian LIVE."}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-200/70 rounded-xl border border-slate-200 bg-white">
          {lineup.map((entry) => {
            const jersey =
              entry.jerseyNumberSnapshot ??
              entry.competitionPlayer.jerseyNumber ??
              entry.competitionPlayer.playerProfile.jerseyNumber;
            const position = entry.positionSnapshot ?? entry.competitionPlayer.playerProfile.position;
            const isEditing = editingId === entry.id;
            return (
              <li className="space-y-2 px-3 py-2.5 text-xs" key={entry.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate font-semibold text-slate-900">
                      <span>
                        {jersey ? `#${jersey} ` : ""}
                        {entry.competitionPlayer.playerProfile.fullName}
                      </span>
                      {entry.isCaptain && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                          C
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {entry.isStarter ? "Starter" : "Cadangan"}
                      {entry.appeared ? " · Tampil" : " · Tidak tampil"}
                      {position ? ` · ${position}` : ""}
                    </p>
                  </div>
                  {editable && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        disabled={pending}
                        onClick={() => {
                          if (isEditing) {
                            setEditingId(null);
                          } else {
                            setEditingId(entry.id);
                            setEditJersey(jersey !== null && jersey !== undefined ? String(jersey) : "");
                            setEditPosition(position ?? "");
                          }
                        }}
                        type="button"
                      >
                        {isEditing ? "Tutup" : "No/Posisi"}
                      </button>
                      <button
                        className={`rounded-lg border px-2 py-1 text-[11px] font-semibold disabled:opacity-50 ${
                          entry.isCaptain
                            ? "border-amber-300 bg-amber-50 text-amber-900"
                            : "border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                        disabled={pending}
                        onClick={() =>
                          run(() =>
                            setMatchLineupAction(
                              matchId,
                              entry.competitionPlayerId,
                              competitionClubId,
                              entry.isStarter,
                              entry.appeared,
                              { isCaptain: !entry.isCaptain },
                            ),
                          )
                        }
                        type="button"
                      >
                        {entry.isCaptain ? "Lepas Kapten" : "Kapten"}
                      </button>
                      <button
                        className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        disabled={pending}
                        onClick={() =>
                          run(() =>
                            setMatchLineupAction(
                              matchId,
                              entry.competitionPlayerId,
                              competitionClubId,
                              !entry.isStarter,
                              entry.appeared,
                            ),
                          )
                        }
                        type="button"
                      >
                        {entry.isStarter ? "Cadangan" : "Starter"}
                      </button>
                      <button
                        className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        disabled={pending}
                        onClick={() =>
                          run(() =>
                            setMatchLineupAction(
                              matchId,
                              entry.competitionPlayerId,
                              competitionClubId,
                              entry.isStarter,
                              !entry.appeared,
                            ),
                          )
                        }
                        type="button"
                      >
                        {entry.appeared ? "Absen" : "Tampil"}
                      </button>
                      <button
                        className="rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        disabled={pending}
                        onClick={() => run(() => removeMatchLineupPlayerAction(matchId, entry.id))}
                        type="button"
                      >
                        Hapus
                      </button>
                    </div>
                  )}
                </div>
                {editable && isEditing && (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-2">
                    <input
                      aria-label="Nomor punggung"
                      className="min-h-8 w-24 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                      max={99}
                      min={1}
                      onChange={(e) => setEditJersey(e.target.value)}
                      placeholder="No (1-99)"
                      type="number"
                      value={editJersey}
                    />
                    <input
                      aria-label="Posisi"
                      className="min-h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                      maxLength={40}
                      onChange={(e) => setEditPosition(e.target.value)}
                      placeholder="Posisi (contoh: GK, CB, MF, FW)"
                      value={editPosition}
                    />
                    <button
                      className="min-h-8 rounded-lg bg-[#123d2e] px-3 text-[11px] font-semibold text-white disabled:opacity-50"
                      disabled={pending}
                      onClick={() =>
                        run(
                          () =>
                            setMatchLineupAction(
                              matchId,
                              entry.competitionPlayerId,
                              competitionClubId,
                              entry.isStarter,
                              entry.appeared,
                              {
                                isCaptain: entry.isCaptain,
                                jerseyNumberSnapshot: editJersey.trim() ? Number(editJersey) : null,
                                positionSnapshot: editPosition.trim() || null,
                              },
                            ),
                          () => setEditingId(null),
                        )
                      }
                      type="button"
                    >
                      Simpan
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
