"use client";

import { useActionState, useState } from "react";
import { createMatchAction } from "../actions";

type CompetitionOption = {
  id: string;
  name: string;
  clubs: Array<{ id: string; club: { id: string; name: string } }>;
};

type RefereeOption = { id: string; fullName: string; email: string };

export default function MatchCreateForm({
  competitions,
  referees,
}: {
  competitions: CompetitionOption[];
  referees: RefereeOption[];
}) {
  const [competitionId, setCompetitionId] = useState("");
  const competition = competitions.find((item) => item.id === competitionId);
  const [state, formAction, pending] = useActionState(createMatchAction, { status: "success" as const, message: "" });

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Buat jadwal pertandingan</h2>
      <form action={formAction} className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">
          Kompetisi
          <select className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" name="competitionId" onChange={(event) => setCompetitionId(event.target.value)} required value={competitionId}>
            <option value="">Pilih kompetisi</option>
            {competitions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Kode pertandingan
          <input className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" maxLength={50} name="code" placeholder="Contoh: U15-R1-01" />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Klub kandang
          <select className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" name="homeCompetitionClubId" required>
            <option value="">Pilih klub kandang</option>
            {competition?.clubs.map((entry) => <option key={entry.id} value={entry.id}>{entry.club.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Klub tandang
          <select className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" name="awayCompetitionClubId" required>
            <option value="">Pilih klub tandang</option>
            {competition?.clubs.map((entry) => <option key={entry.id} value={entry.id}>{entry.club.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Waktu kickoff
          <input className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" name="kickoffAt" required type="datetime-local" />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Lokasi
          <input className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" maxLength={200} name="venue" placeholder="Nama stadion atau lokasi" />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Putaran
          <input className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" min={1} name="round" type="number" />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Leg
          <select className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" defaultValue="1" name="leg">
            <option value="1">Leg 1</option>
            <option value="2">Leg 2</option>
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700 md:col-span-2">
          Wasit
          <select className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" defaultValue="" name="refereeId">
            <option value="">Belum ditugaskan</option>
            {referees.map((referee) => <option key={referee.id} value={referee.id}>{referee.fullName} · {referee.email}</option>)}
          </select>
        </label>
        {state.message && <p className={`md:col-span-2 rounded-xl border p-3 text-sm ${state.status === "error" ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`} role={state.status === "error" ? "alert" : "status"}>{state.message}</p>}
        <button className="min-h-11 rounded-xl bg-[#123d2e] px-5 text-sm font-semibold text-white disabled:opacity-50 md:col-span-2" disabled={pending} type="submit">
          {pending ? "Menyimpan..." : "Buat jadwal"}
        </button>
      </form>
    </section>
  );
}
