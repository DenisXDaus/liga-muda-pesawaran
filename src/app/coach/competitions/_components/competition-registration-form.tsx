"use client";

import { useState, useTransition } from "react";
import { submitCompetitionRegistrationAction } from "../actions";

type Player = {
  id: string;
  fullName: string;
  photoUrl: string | null;
  birthDate: Date;
  position: string | null;
  jerseyNumber: number | null;
  age: number | null;
  qualifyingDocumentCount: number;
  eligible: boolean;
  missing: string[];
};

export default function CompetitionRegistrationForm({
  competitionId,
  open,
  players,
}: {
  competitionId: string;
  open: boolean;
  players: Player[];
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ status: "success" | "error"; message: string } | null>(null);

  function submit() {
    setFeedback(null);
    startTransition(async () => {
      const result = await submitCompetitionRegistrationAction(competitionId, selected);
      setFeedback(result);
      if (result.status === "success") setSelected([]);
    });
  }

  return (
    <div className="space-y-4">
      {players.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
          Tidak ada pemain yang cocok dengan pencarian atau filter.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {players.map((player) => (
            <label
              className={`relative rounded-2xl border p-4 transition ${player.eligible && open ? "cursor-pointer hover:border-emerald-400" : "cursor-not-allowed opacity-75"} ${selected.includes(player.id) ? "border-emerald-700 ring-2 ring-emerald-700/10" : "border-slate-200"}`}
              key={player.id}
            >
              <div className="flex items-start gap-3">
                {player.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt={`Foto ${player.fullName}`} className="size-14 rounded-xl object-cover" src={player.photoUrl} />
                ) : (
                  <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-lg font-bold text-slate-500">
                    {player.fullName.trim().charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="break-words font-semibold text-slate-900">{player.fullName}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {player.age === null ? "Umur tidak dapat dihitung" : `${player.age} tahun`}
                    {player.position ? ` · ${player.position}` : ""}
                  </p>
                </div>
                <input
                  checked={selected.includes(player.id)}
                  className="mt-1 size-4 accent-emerald-800"
                  disabled={!player.eligible || !open || pending}
                  onChange={(event) => setSelected((current) => event.target.checked
                    ? [...current, player.id]
                    : current.filter((id) => id !== player.id))}
                  type="checkbox"
                  value={player.id}
                />
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
                <div>
                  <dt className="text-slate-500">Tanggal lahir</dt>
                  <dd className="mt-1 font-medium text-slate-800">{formatBirthDate(player.birthDate)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Nomor punggung</dt>
                  <dd className="mt-1 font-medium text-slate-800">{player.jerseyNumber ?? "Belum diisi"}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-500">Dokumen memenuhi syarat</dt>
                  <dd className="mt-1 font-medium text-slate-800">{player.qualifyingDocumentCount} dokumen (PENDING/APPROVED)</dd>
                </div>
              </dl>
              {!player.eligible && (
                <p className="mt-3 rounded-lg bg-rose-50 p-3 text-xs leading-5 text-rose-700">
                  Kekurangan: {player.missing.join(", ")}
                </p>
              )}
            </label>
          ))}
        </div>
      )}

      <div className="sticky bottom-20 z-10 rounded-2xl border border-slate-200 bg-white p-4 shadow-lg lg:bottom-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-semibold text-slate-800">{selected.length} pemain dipilih</p>
          <button
            className="min-h-11 rounded-xl bg-[#123d2e] px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!open || pending || selected.length === 0}
            onClick={submit}
            type="button"
          >
            {pending ? "Mengirim..." : "Konfirmasi & kirim pendaftaran"}
          </button>
        </div>
      </div>

      {feedback && (
        <p
          className={`rounded-xl border p-4 text-sm ${feedback.status === "error" ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}
          role={feedback.status === "error" ? "alert" : "status"}
        >
          {feedback.message}
        </p>
      )}
    </div>
  );
}

function formatBirthDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeZone: "Asia/Jakarta",
  }).format(value);
}
