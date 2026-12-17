"use client";

import { useActionState } from "react";
import { updateMatchScheduleAction } from "../actions";

type ClubEntryOption = { id: string; club: { id: string; name: string } };
type RefereeOption = { id: string; fullName: string; email: string };

export default function MatchScheduleEditForm({
  match,
  approvedClubs,
  referees,
  editable,
}: {
  match: {
    id: string;
    code: string | null;
    competitionId: string;
    homeCompetitionClubId: string;
    awayCompetitionClubId: string;
    kickoffAtIso: string;
    venue: string | null;
    round: number | null;
    leg: number;
    refereeId: string | null;
    refereeName: string | null;
  };
  approvedClubs: ClubEntryOption[];
  referees: RefereeOption[];
  editable: boolean;
}) {
  const boundAction = updateMatchScheduleAction.bind(null, match.id);
  const [state, formAction, pending] = useActionState(boundAction, {
    status: "idle" as const,
    message: null as string | null,
  });

  if (!editable) {
    return (
      <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
        Jadwal, klub, dan penugasan Wasit dikunci karena pertandingan sudah berlangsung, hasil telah dikirim, atau sudah selesai.
      </p>
    );
  }

  return (
    <form action={formAction} className="grid gap-4 md:grid-cols-2">
      <input name="competitionId" type="hidden" value={match.competitionId} />
      <label className="text-sm font-medium text-slate-700">
        Kode pertandingan
        <input
          className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
          defaultValue={match.code ?? ""}
          maxLength={50}
          name="code"
        />
      </label>
      <label className="text-sm font-medium text-slate-700">
        Waktu kickoff (WIB)
        <input
          className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
          defaultValue={match.kickoffAtIso}
          name="kickoffAt"
          required
          type="datetime-local"
        />
      </label>
      <label className="text-sm font-medium text-slate-700">
        Klub kandang
        <select
          className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
          defaultValue={match.homeCompetitionClubId}
          name="homeCompetitionClubId"
          required
        >
          {approvedClubs.map((entry) => (
            <option key={entry.id} value={entry.id}>{entry.club.name}</option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium text-slate-700">
        Klub tandang
        <select
          className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
          defaultValue={match.awayCompetitionClubId}
          name="awayCompetitionClubId"
          required
        >
          {approvedClubs.map((entry) => (
            <option key={entry.id} value={entry.id}>{entry.club.name}</option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium text-slate-700">
        Lokasi
        <input
          className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
          defaultValue={match.venue ?? ""}
          maxLength={200}
          name="venue"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-medium text-slate-700">
          Putaran
          <input
            className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
            defaultValue={match.round ?? ""}
            min={1}
            name="round"
            type="number"
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Leg
          <select
            className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            defaultValue={String(match.leg)}
            name="leg"
          >
            <option value="1">Leg 1</option>
            <option value="2">Leg 2</option>
          </select>
        </label>
      </div>
      <label className="text-sm font-medium text-slate-700">
        Akun login Wasit
        <select
          className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
          defaultValue={match.refereeId ?? ""}
          name="refereeId"
        >
          <option value="">Belum ditugaskan</option>
          {referees.map((referee) => (
            <option key={referee.id} value={referee.id}>
              {referee.fullName} · {referee.email}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium text-slate-700">
        Nama petugas operasional Wasit
        <input
          className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
          defaultValue={match.refereeName ?? ""}
          maxLength={120}
          name="refereeName"
          placeholder="Nama petugas yang memimpin di lapangan"
        />
      </label>
      {state.message && (
        <p
          className={`rounded-xl border p-3 text-sm md:col-span-2 ${
            state.status === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
          role={state.status === "error" ? "alert" : "status"}
        >
          {state.message}
        </p>
      )}
      <button
        className="min-h-11 rounded-xl bg-[#123d2e] px-5 text-sm font-semibold text-white disabled:opacity-50 md:col-span-2"
        disabled={pending}
        type="submit"
      >
        {pending ? "Menyimpan perubahan..." : "Simpan perubahan jadwal & Wasit"}
      </button>
    </form>
  );
}
