"use client";

import { useActionState, useState } from "react";
import { generateDoubleRoundRobinAction } from "../actions";

type CompetitionOption = {
  id: string;
  name: string;
  _count: { matches: number };
  clubs: Array<{ id: string; club: { id: string; name: string } }>;
};

export default function MatchGenerateForm({
  competitions,
}: {
  competitions: CompetitionOption[];
}) {
  const [competitionId, setCompetitionId] = useState("");
  const selected = competitions.find((c) => c.id === competitionId);
  const [state, formAction, pending] = useActionState(generateDoubleRoundRobinAction, {
    status: "idle" as const,
    message: "",
  });

  const clubCount = selected?.clubs.length ?? 0;
  const expectedMatches = clubCount >= 2 ? clubCount * (clubCount - 1) : 0;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Generator jadwal Double Round-Robin</h2>
          <p className="mt-1 text-xs text-slate-500">
            Membuat seluruh jadwal kandang-tandang (Leg 1 & Leg 2) otomatis dari klub yang berstatus Disetujui.
          </p>
        </div>
        {selected && (
          <p className="text-xs font-semibold text-emerald-800">
            {clubCount} klub disetujui · {expectedMatches} pertandingan ({selected._count.matches} sudah ada)
          </p>
        )}
      </div>

      <form action={formAction} className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <label className="text-sm font-medium text-slate-700">
          Kompetisi
          <select
            className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            name="competitionId"
            onChange={(event) => setCompetitionId(event.target.value)}
            required
            value={competitionId}
          >
            <option value="">Pilih kompetisi</option>
            {competitions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.clubs.length} klub · {item._count.matches} jadwal)
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Kickoff putaran pertama
          <input
            className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
            name="startKickoffAt"
            required
            type="datetime-local"
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Jarak antar putaran (hari)
          <input
            className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
            defaultValue={7}
            max={60}
            min={1}
            name="intervalDays"
            required
            type="number"
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Lokasi default (opsional)
          <input
            className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
            maxLength={200}
            name="venue"
            placeholder="Stadion / lapangan utama"
          />
        </label>

        {state.message && (
          <p
            className={`rounded-xl border p-3 text-sm md:col-span-2 xl:col-span-4 ${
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
          className="min-h-11 rounded-xl border border-emerald-800 bg-emerald-50 px-5 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-100 disabled:opacity-50 md:col-span-2 xl:col-span-4"
          disabled={pending || !selected || clubCount < 2 || (selected?._count.matches ?? 0) > 0}
          type="submit"
        >
          {pending ? "Membuat jadwal otomatis..." : "Generate jadwal Double Round-Robin"}
        </button>
      </form>
    </section>
  );
}
