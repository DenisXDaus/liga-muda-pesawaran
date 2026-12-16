"use client";

import { useState, useTransition } from "react";
import {
  populateCoachMatchLineupAction,
  removeCoachMatchLineupPlayerAction,
  setCoachMatchLineupAction,
} from "../actions";

type EligiblePlayer = {
  id: string;
  jerseyNumber: number | null;
  playerProfile: {
    id: string;
    fullName: string;
    position: string | null;
    jerseyNumber: number | null;
  };
};

type ClubLineupItem = {
  id: string;
  competitionPlayerId: string;
  isStarter: boolean;
  appeared: boolean;
  competitionPlayer: {
    jerseyNumber: number | null;
    playerProfile: {
      fullName: string;
      position: string | null;
      jerseyNumber: number | null;
    };
  };
};

export default function CoachLineupForm({
  matchId,
  clubName,
  eligiblePlayers,
  lineup,
  editable,
}: {
  matchId: string;
  clubName: string;
  eligiblePlayers: EligiblePlayer[];
  lineup: ClubLineupItem[];
  editable: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState("");
  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [isStarter, setIsStarter] = useState(true);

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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Susunan pemain {clubName}</h2>
          <p className="mt-1 text-xs text-slate-500">
            {editable
              ? "Atur daftar pemain yang dibawa sebelum kickoff. Hanya pemain yang sudah disetujui Admin pada kompetisi ini yang tersedia."
              : "Susunan pemain dikunci karena pertandingan sudah dimulai atau selesai."}
          </p>
        </div>
        {editable && availableToAdd.length > 0 && (
          <button
            className="min-h-10 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
            disabled={pending}
            onClick={() => run(() => populateCoachMatchLineupAction(matchId))}
            type="button"
          >
            + Masukkan semua roster ({availableToAdd.length})
          </button>
        )}
      </div>

      {editable && availableToAdd.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <select
            aria-label="Pilih pemain untuk ditambahkan"
            className="min-h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm"
            disabled={pending}
            onChange={(e) => setSelectedPlayerId(e.target.value)}
            value={selectedPlayerId}
          >
            <option value="">Pilih pemain resmi klub...</option>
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
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <input checked={isStarter} onChange={(e) => setIsStarter(e.target.checked)} type="checkbox" />
            Starter
          </label>
          <button
            className="min-h-10 rounded-xl bg-[#123d2e] px-4 text-xs font-semibold text-white disabled:opacity-50"
            disabled={pending || !selectedPlayerId}
            onClick={() =>
              run(
                () => setCoachMatchLineupAction(matchId, selectedPlayerId, isStarter),
                () => setSelectedPlayerId(""),
              )
            }
            type="button"
          >
            Tambahkan
          </button>
        </div>
      )}

      {feedback && (
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700" role="status">
          {feedback}
        </p>
      )}

      {lineup.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
          {eligiblePlayers.length === 0
            ? "Belum ada pemain klub Anda yang berstatus Disetujui pada kompetisi ini."
            : "Belum ada pemain yang dimasukkan ke daftar susunan pemain pertandingan."}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {lineup.map((entry) => {
            const jersey = entry.competitionPlayer.jerseyNumber ?? entry.competitionPlayer.playerProfile.jerseyNumber;
            return (
              <li className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm" key={entry.id}>
                <div>
                  <p className="font-semibold text-slate-900">
                    {jersey ? `#${jersey} ` : ""}
                    {entry.competitionPlayer.playerProfile.fullName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {entry.isStarter ? "Starter" : "Cadangan"}
                    {entry.competitionPlayer.playerProfile.position ? ` · ${entry.competitionPlayer.playerProfile.position}` : ""}
                  </p>
                </div>
                {editable && (
                  <div className="flex items-center gap-2">
                    <button
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      disabled={pending}
                      onClick={() => run(() => setCoachMatchLineupAction(matchId, entry.competitionPlayerId, !entry.isStarter))}
                      type="button"
                    >
                      {entry.isStarter ? "Jadi Cadangan" : "Jadi Starter"}
                    </button>
                    <button
                      className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      disabled={pending}
                      onClick={() => run(() => removeCoachMatchLineupPlayerAction(matchId, entry.id))}
                      type="button"
                    >
                      Hapus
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
