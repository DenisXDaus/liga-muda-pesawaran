"use client";

import Link from "next/link";
import { useActionState, useMemo, useState, useTransition } from "react";
import ClubLogo from "@/components/club-logo";
import { MatchStatus } from "@/generated/prisma/enums";
import {
  isApprovedMatchStatus,
  isLiveMatchStatus,
  isSubmittedMatchStatus,
  isUpcomingMatchStatus,
  matchStatusLabel,
  selectableAdminFilterStatuses,
} from "@/lib/match-rules";
import { generateDoubleRoundRobinFixtures } from "@/lib/schedule-generator";
import { bulkScheduleMatchesAction, createMatchAction } from "../actions";

export type MatchCenterMatch = {
  id: string;
  code: string | null;
  kickoffAt: string;
  venue: string | null;
  round: number | null;
  leg: number;
  homeScore: number | null;
  awayScore: number | null;
  status: MatchStatus;
  refereeName: string | null;
  competition: {
    id: string;
    name: string;
    season: { id: string; name: string; year: number };
    ageCategory: { id: string; name: string };
  };
  homeEntry: { club: { id: string; name: string; logoUrl: string | null } };
  awayEntry: { club: { id: string; name: string; logoUrl: string | null } };
  referee: { id: string; fullName: string } | null;
};

export type MatchCenterCompetitionOption = {
  id: string;
  name: string;
  season: { id: string; name: string; year: number };
  ageCategory: { id: string; name: string; code: string | null };
  clubs: Array<{ id: string; club: { id: string; name: string; logoUrl: string | null } }>;
  matches: Array<{ homeCompetitionClubId: string; awayCompetitionClubId: string; leg: number; round: number | null }>;
};

type RefereeOption = { id: string; fullName: string; email: string };
type SeasonOption = { id: string; name: string; year: number };
type CategoryOption = { id: string; name: string; code: string | null };

type MatchTab = "all" | "upcoming" | "live" | "pending" | "finished";

export default function MatchCenterClient({
  matches,
  competitions,
  seasons,
  ageCategories,
  referees,
  initialFilters,
}: {
  matches: MatchCenterMatch[];
  competitions: MatchCenterCompetitionOption[];
  seasons: SeasonOption[];
  ageCategories: CategoryOption[];
  referees: RefereeOption[];
  initialFilters: {
    q: string;
    status: MatchStatus | "ALL";
    competitionId: string;
    seasonId: string;
    ageCategoryId: string;
    tab: MatchTab;
  };
}) {
  const [activeTab, setActiveTab] = useState<MatchTab>(initialFilters.tab);
  const [createOpen, setCreateOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);

  const summary = useMemo(() => {
    let upcoming = 0;
    let live = 0;
    let pending = 0;
    let finished = 0;
    for (const m of matches) {
      if (isUpcomingMatchStatus(m.status)) upcoming += 1;
      else if (isLiveMatchStatus(m.status)) live += 1;
      else if (isSubmittedMatchStatus(m.status)) pending += 1;
      else if (isApprovedMatchStatus(m.status)) finished += 1;
    }
    return { total: matches.length, upcoming, live, pending, finished };
  }, [matches]);

  const visibleMatches = useMemo(() => {
    if (activeTab === "all") return matches;
    return matches.filter((m) => {
      if (activeTab === "upcoming") return isUpcomingMatchStatus(m.status);
      if (activeTab === "live") return isLiveMatchStatus(m.status);
      if (activeTab === "pending") return isSubmittedMatchStatus(m.status);
      return isApprovedMatchStatus(m.status);
    });
  }, [activeTab, matches]);

  const tabs: Array<{ key: MatchTab; label: string; count: number }> = [
    { key: "all", label: "Semua", count: summary.total },
    { key: "upcoming", label: "Akan Datang", count: summary.upcoming },
    { key: "live", label: "Live", count: summary.live },
    { key: "pending", label: "Menunggu Verifikasi", count: summary.pending },
    { key: "finished", label: "Selesai", count: summary.finished },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">MATCH CENTER</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Jadwal & Pertandingan</h2>
          <p className="mt-1 text-sm text-slate-500">
            Kelola jadwal, hasil, dan jalannya pertandingan Liga Muda Pesawaran.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-emerald-800 bg-emerald-50 px-4 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-100"
            onClick={() => setBulkOpen(true)}
            type="button"
          >
            Generate Pasangan Pertandingan
          </button>
          <button
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0d2d22] px-4 text-sm font-semibold text-white transition hover:bg-emerald-950"
            onClick={() => setCreateOpen(true)}
            type="button"
          >
            + Buat Pertandingan
          </button>
        </div>
      </div>

      <section aria-label="Ringkasan pertandingan" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <SummaryStat label="Total Pertandingan" value={summary.total} tone="slate" />
        <SummaryStat label="Akan Datang" value={summary.upcoming} tone="sky" />
        <SummaryStat label="LIVE" value={summary.live} tone="rose" pulse={summary.live > 0} />
        <SummaryStat label="Menunggu Verifikasi" value={summary.pending} tone="amber" />
        <SummaryStat label="Selesai (Resmi)" value={summary.finished} tone="emerald" />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 px-4 pt-3 pb-3 sm:px-5" role="tablist">
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                aria-selected={active}
                className={`inline-flex min-h-9 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition ${
                  active
                    ? "bg-[#0d2d22] text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                role="tab"
                type="button"
              >
                {tab.key === "live" && summary.live > 0 && (
                  <span className="size-1.5 animate-pulse rounded-full bg-rose-500" />
                )}
                <span>{tab.label}</span>
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? "bg-white/15 text-white" : "bg-slate-100 text-slate-600"}`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <form action="/admin/matches" className="grid gap-2 border-b border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_160px_180px_150px_150px_auto] sm:px-5">
          <input
            className="min-h-10 rounded-xl border border-slate-200 bg-white px-3.5 text-sm"
            defaultValue={initialFilters.q}
            name="q"
            placeholder="Cari klub, kode, lokasi, atau petugas..."
          />
          <select className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs" defaultValue={initialFilters.seasonId} name="seasonId">
            <option value="">Semua musim</option>
            {seasons.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs" defaultValue={initialFilters.competitionId} name="competitionId">
            <option value="">Semua kompetisi</option>
            {competitions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs" defaultValue={initialFilters.ageCategoryId} name="ageCategoryId">
            <option value="">Semua kategori</option>
            {ageCategories.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <select className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs" defaultValue={initialFilters.status} name="status">
            <option value="ALL">Semua status</option>
            {selectableAdminFilterStatuses.map((s) => (
              <option key={s} value={s}>{matchStatusLabel(s)}</option>
            ))}
          </select>
          <button className="min-h-10 rounded-xl bg-[#0d2d22] px-4 text-xs font-semibold text-white hover:bg-emerald-950" type="submit">
            Terapkan
          </button>
        </form>

        {visibleMatches.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">Belum ada pertandingan pada tampilan ini.</p>
            <p className="mt-1 text-xs text-slate-500">
              Gunakan tombol <strong>Buat Pertandingan</strong> atau <strong>Generate Pasangan Pertandingan</strong> untuk menyusun jadwal.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleMatches.map((match) => {
              const isLive = isLiveMatchStatus(match.status);
              const officerDisplay = match.refereeName
                ? `${match.refereeName}${match.referee ? ` (${match.referee.fullName})` : ""}`
                : match.referee?.fullName ?? "Belum ditentukan";

              return (
                <article className="p-4 transition hover:bg-slate-50/70 sm:p-5" key={match.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-emerald-900">{match.competition.name}</span>
                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                        {match.competition.ageCategory.name}
                      </span>
                      {match.code && <span className="font-mono text-[11px] text-slate-400">{match.code}</span>}
                      {match.round && (
                        <span>· Putaran {match.round} (Leg {match.leg})</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <time className="font-medium text-slate-700" dateTime={match.kickoffAt}>
                        {formatDateTime(match.kickoffAt)}
                      </time>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          isLive
                            ? "bg-rose-100 text-rose-800"
                            : isSubmittedMatchStatus(match.status)
                              ? "bg-amber-100 text-amber-900"
                              : isApprovedMatchStatus(match.status)
                                ? "bg-emerald-100 text-emerald-900"
                                : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {isLive && <span className="size-1.5 animate-pulse rounded-full bg-rose-600" />}
                        {matchStatusLabel(match.status)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-5">
                    <div className="flex min-w-0 items-center justify-end gap-3 text-right">
                      <span className="truncate text-sm font-semibold text-slate-900 sm:text-base">
                        {match.homeEntry.club.name}
                      </span>
                      <ClubLogo logoUrl={match.homeEntry.club.logoUrl} name={match.homeEntry.club.name} />
                    </div>
                    <div className="rounded-xl bg-[#0d2d22] px-4 py-2 text-center text-lg font-black tabular-nums text-white sm:px-5 sm:text-xl">
                      {match.homeScore ?? "-"} : {match.awayScore ?? "-"}
                    </div>
                    <div className="flex min-w-0 items-center gap-3">
                      <ClubLogo logoUrl={match.awayEntry.club.logoUrl} name={match.awayEntry.club.name} />
                      <span className="truncate text-sm font-semibold text-slate-900 sm:text-base">
                        {match.awayEntry.club.name}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span>Lokasi: <strong className="font-medium text-slate-700">{match.venue || "Belum ditentukan"}</strong></span>
                      <span>Wasit: <strong className="font-medium text-slate-700">{officerDisplay}</strong></span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800" href={`/admin/matches/${match.id}`}>
                        Detail
                      </Link>
                      <Link className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50" href={`/admin/matches/${match.id}#edit-jadwal`}>
                        Edit Jadwal
                      </Link>
                      <Link className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50" href={`/admin/matches/${match.id}#edit-jadwal`}>
                        Atur Wasit
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {createOpen && (
        <CreateMatchModal
          competitions={competitions}
          onClose={() => setCreateOpen(false)}
          referees={referees}
        />
      )}

      {bulkOpen && (
        <BulkScheduleModal
          competitions={competitions}
          onClose={() => setBulkOpen(false)}
          referees={referees}
        />
      )}
    </div>
  );
}

function SummaryStat({
  label,
  value,
  tone,
  pulse = false,
}: {
  label: string;
  value: number;
  tone: "slate" | "sky" | "rose" | "amber" | "emerald";
  pulse?: boolean;
}) {
  const styles = {
    slate: "border-slate-200 bg-white text-slate-900",
    sky: "border-sky-200 bg-sky-50/60 text-sky-950",
    rose: "border-rose-200 bg-rose-50/70 text-rose-950",
    amber: "border-amber-200 bg-amber-50/70 text-amber-950",
    emerald: "border-emerald-200 bg-emerald-50/70 text-emerald-950",
  };
  return (
    <div className={`rounded-2xl border p-4 shadow-xs ${styles[tone]}`}>
      <p className="flex items-center gap-1.5 text-[11px] font-semibold opacity-75">
        {pulse && <span className="size-2 animate-pulse rounded-full bg-rose-600" />}
        {label}
      </p>
      <p className="mt-1.5 text-2xl font-bold tabular-nums">{value}</p>
    </div>
  );
}

function CreateMatchModal({
  competitions,
  referees,
  onClose,
}: {
  competitions: MatchCenterCompetitionOption[];
  referees: RefereeOption[];
  onClose: () => void;
}) {
  const [competitionId, setCompetitionId] = useState(competitions[0]?.id ?? "");
  const [homeId, setHomeId] = useState("");
  const [awayId, setAwayId] = useState("");
  const [state, formAction, pending] = useActionState(createMatchAction, {
    status: "idle" as const,
    message: "",
  });

  const selectedCompetition = competitions.find((c) => c.id === competitionId);
  const clubs = selectedCompetition?.clubs ?? [];

  return (
    <div aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs" role="dialog">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">BUAT SATU PERTANDINGAN</p>
            <h3 className="mt-1 text-xl font-semibold text-slate-900">Buat Jadwal Pertandingan</h3>
            <p className="mt-1 text-xs text-slate-500">
              Klub diambil otomatis dari peserta kompetisi yang disetujui; kode pertandingan dibuat otomatis.
            </p>
          </div>
          <button
            aria-label="Tutup modal"
            className="inline-flex size-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
            onClick={onClose}
            type="button"
          >
            ✕
          </button>
        </div>

        <form action={formAction} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
            1. Pilih Kompetisi
            <select
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              name="competitionId"
              onChange={(e) => {
                setCompetitionId(e.target.value);
                setHomeId("");
                setAwayId("");
              }}
              required
              value={competitionId}
            >
              <option value="">Pilih kompetisi</option>
              {competitions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.season.name} ({item.ageCategory.name} · {item.clubs.length} klub disetujui)
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-700">
            2. Klub Kandang
            <select
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              name="homeCompetitionClubId"
              onChange={(e) => setHomeId(e.target.value)}
              required
              value={homeId}
            >
              <option value="">Pilih klub kandang</option>
              {clubs.map((entry) => (
                <option disabled={entry.id === awayId} key={entry.id} value={entry.id}>
                  {entry.club.name}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-700">
            3. Klub Tandang
            <select
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              name="awayCompetitionClubId"
              onChange={(e) => setAwayId(e.target.value)}
              required
              value={awayId}
            >
              <option value="">Pilih klub tandang</option>
              {clubs.map((entry) => (
                <option disabled={entry.id === homeId} key={entry.id} value={entry.id}>
                  {entry.club.name}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-700">
            4. Tanggal Pertandingan
            <input className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" name="date" required type="date" />
          </label>

          <label className="text-xs font-semibold text-slate-700">
            5. Jam Kickoff (WIB)
            <input className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" name="time" required type="time" />
          </label>

          <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
            6. Lokasi / Lapangan
            <input
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
              maxLength={200}
              name="venue"
              placeholder="Contoh: Lapangan Utama Pesawaran"
            />
          </label>

          <label className="text-xs font-semibold text-slate-700">
            7a. Akun Login Wasit
            <select className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm" defaultValue="" name="refereeId">
              <option value="">Belum ditugaskan</option>
              {referees.map((ref) => (
                <option key={ref.id} value={ref.id}>
                  {ref.fullName} · {ref.email}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-700">
            7b. Nama Petugas Operasional Wasit
            <input
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
              maxLength={120}
              name="refereeName"
              placeholder="Nama petugas yang memimpin di lapangan"
            />
          </label>

          <label className="text-xs font-semibold text-slate-700">
            Putaran (opsional)
            <input className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" min={1} name="round" type="number" />
          </label>

          <label className="text-xs font-semibold text-slate-700">
            Leg
            <select className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm" defaultValue="1" name="leg">
              <option value="1">Leg 1</option>
              <option value="2">Leg 2</option>
            </select>
          </label>

          {state.message && (
            <p
              className={`rounded-xl border p-3 text-sm sm:col-span-2 ${
                state.status === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-900"
              }`}
              role={state.status === "error" ? "alert" : "status"}
            >
              {state.message}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4 sm:col-span-2">
            <button className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50" onClick={onClose} type="button">
              Tutup
            </button>
            <button
              className="min-h-11 rounded-xl bg-[#0d2d22] px-5 text-sm font-semibold text-white hover:bg-emerald-950 disabled:opacity-50"
              disabled={pending || !competitionId || !homeId || !awayId || homeId === awayId}
              type="submit"
            >
              {pending ? "Menyimpan..." : "Simpan Jadwal"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

type BulkRowDraft = {
  key: string;
  round: number;
  leg: 1 | 2;
  homeCompetitionClubId: string;
  awayCompetitionClubId: string;
  homeName: string;
  awayName: string;
  alreadyScheduled: boolean;
  date: string;
  time: string;
  venue: string;
  refereeId: string;
  refereeName: string;
};

function BulkScheduleModal({
  competitions,
  referees,
  onClose,
}: {
  competitions: MatchCenterCompetitionOption[];
  referees: RefereeOption[];
  onClose: () => void;
}) {
  const [competitionId, setCompetitionId] = useState(competitions[0]?.id ?? "");
  const [defaultVenue, setDefaultVenue] = useState("");
  const [defaultRefereeId, setDefaultRefereeId] = useState(referees[0]?.id ?? "");
  const [draftEdits, setDraftEdits] = useState<Record<string, Partial<BulkRowDraft>>>({});
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ status: "success" | "error"; message: string } | null>(null);

  const selectedCompetition = competitions.find((c) => c.id === competitionId);

  const rows: BulkRowDraft[] = useMemo(() => {
    if (!selectedCompetition || selectedCompetition.clubs.length < 2) return [];
    const clubNameMap = new Map(selectedCompetition.clubs.map((c) => [c.id, c.club.name]));
    const existingKeys = new Set(
      selectedCompetition.matches.map((m) => `${m.homeCompetitionClubId}->${m.awayCompetitionClubId}`),
    );
    const fixtures = generateDoubleRoundRobinFixtures(selectedCompetition.clubs.map((c) => c.id));
    return fixtures.map((f) => {
      const key = `${f.homeCompetitionClubId}->${f.awayCompetitionClubId}`;
      const edit = draftEdits[key] ?? {};
      return {
        key,
        round: f.round,
        leg: f.leg,
        homeCompetitionClubId: f.homeCompetitionClubId,
        awayCompetitionClubId: f.awayCompetitionClubId,
        homeName: clubNameMap.get(f.homeCompetitionClubId) ?? "Klub",
        awayName: clubNameMap.get(f.awayCompetitionClubId) ?? "Klub",
        alreadyScheduled: existingKeys.has(key),
        date: edit.date ?? "",
        time: edit.time ?? "",
        venue: edit.venue ?? defaultVenue,
        refereeId: edit.refereeId ?? defaultRefereeId,
        refereeName: edit.refereeName ?? "",
      };
    });
  }, [selectedCompetition, draftEdits, defaultVenue, defaultRefereeId]);

  const unscheduledCount = rows.filter((r) => !r.alreadyScheduled).length;
  const readyToSaveRows = rows.filter((r) => !r.alreadyScheduled && r.date && r.time);

  function updateRow(key: string, patch: Partial<BulkRowDraft>) {
    setDraftEdits((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  }

  function handleSaveReadyRows() {
    if (!competitionId || readyToSaveRows.length === 0) return;
    setFeedback(null);
    startTransition(async () => {
      const result = await bulkScheduleMatchesAction({
        competitionId,
        rows: readyToSaveRows.map((r) => ({
          homeCompetitionClubId: r.homeCompetitionClubId,
          awayCompetitionClubId: r.awayCompetitionClubId,
          round: r.round,
          leg: r.leg,
          date: r.date,
          time: r.time,
          venue: r.venue.trim() || null,
          refereeId: r.refereeId || null,
          refereeName: r.refereeName.trim() || null,
        })),
      });
      setFeedback(result);
    });
  }

  return (
    <div aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-5" role="dialog">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">DOUBLE ROUND-ROBIN & BULK SCHEDULING</p>
            <h3 className="mt-1 text-xl font-semibold text-slate-900">Generate Pasangan Pertandingan</h3>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Setiap klub bertemu semua klub lainnya dua kali: Leg 1 sebagai tuan rumah dan Leg 2 bergantian sebagai tamu. Generator hanya membuat pasangan; Anda mengatur tanggal, jam, lokasi, dan Wasit secara bertahap atau sekaligus.
            </p>
          </div>
          <button
            aria-label="Tutup modal"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
            onClick={onClose}
            type="button"
          >
            ✕
          </button>
        </div>

        <div className="grid gap-3 border-b border-slate-100 bg-slate-50/80 px-6 py-4 sm:grid-cols-3">
          <label className="text-xs font-semibold text-slate-700">
            Kompetisi
            <select
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              onChange={(e) => {
                setCompetitionId(e.target.value);
                setDraftEdits({});
                setFeedback(null);
              }}
              value={competitionId}
            >
              <option value="">Pilih kompetisi</option>
              {competitions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.clubs.length} klub disetujui)
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Lokasi default (opsional)
            <input
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              onChange={(e) => setDefaultVenue(e.target.value)}
              placeholder="Terisi otomatis untuk semua baris"
              value={defaultVenue}
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Akun Wasit default (opsional)
            <select
              className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              onChange={(e) => setDefaultRefereeId(e.target.value)}
              value={defaultRefereeId}
            >
              <option value="">Tidak dipilih</option>
              {referees.map((ref) => (
                <option key={ref.id} value={ref.id}>{ref.fullName}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex-1 overflow-auto px-6 py-4">
          {!selectedCompetition ? (
            <p className="py-10 text-center text-sm text-slate-500">Pilih kompetisi terlebih dahulu.</p>
          ) : selectedCompetition.clubs.length < 2 ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-center text-sm text-amber-900">
              Kompetisi ini baru memiliki {selectedCompetition.clubs.length} klub disetujui. Minimal 2 klub disetujui diperlukan untuk menghasilkan pasangan Double Round-Robin.
            </p>
          ) : (
            <table className="w-full min-w-[920px] text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Pertandingan</th>
                  <th className="px-2 py-2.5">Tanggal</th>
                  <th className="px-2 py-2.5">Jam (WIB)</th>
                  <th className="px-2 py-2.5">Lokasi</th>
                  <th className="px-2 py-2.5">Akun Wasit</th>
                  <th className="px-2 py-2.5">Nama Petugas</th>
                  <th className="px-2 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr className={row.alreadyScheduled ? "bg-slate-50/70 opacity-65" : ""} key={row.key}>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-slate-900">{row.homeName} vs {row.awayName}</p>
                      <p className="text-[11px] text-slate-500">Leg {row.leg} · Putaran {row.round}</p>
                    </td>
                    <td className="px-2 py-2">
                      <input
                        className="min-h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs disabled:bg-slate-100"
                        disabled={row.alreadyScheduled || pending}
                        onChange={(e) => updateRow(row.key, { date: e.target.value })}
                        type="date"
                        value={row.date}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        className="min-h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs disabled:bg-slate-100"
                        disabled={row.alreadyScheduled || pending}
                        onChange={(e) => updateRow(row.key, { time: e.target.value })}
                        type="time"
                        value={row.time}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        className="min-h-9 w-40 rounded-lg border border-slate-200 bg-white px-2 text-xs disabled:bg-slate-100"
                        disabled={row.alreadyScheduled || pending}
                        maxLength={200}
                        onChange={(e) => updateRow(row.key, { venue: e.target.value })}
                        placeholder="Lapangan"
                        value={row.venue}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <select
                        className="min-h-9 w-36 rounded-lg border border-slate-200 bg-white px-2 text-xs disabled:bg-slate-100"
                        disabled={row.alreadyScheduled || pending}
                        onChange={(e) => updateRow(row.key, { refereeId: e.target.value })}
                        value={row.refereeId}
                      >
                        <option value="">Belum ada</option>
                        {referees.map((ref) => (
                          <option key={ref.id} value={ref.id}>{ref.fullName}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2 py-2">
                      <input
                        className="min-h-9 w-36 rounded-lg border border-slate-200 bg-white px-2 text-xs disabled:bg-slate-100"
                        disabled={row.alreadyScheduled || pending}
                        maxLength={120}
                        onChange={(e) => updateRow(row.key, { refereeName: e.target.value })}
                        placeholder="Petugas lapangan"
                        value={row.refereeName}
                      />
                    </td>
                    <td className="px-2 py-2">
                      {row.alreadyScheduled ? (
                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                          Sudah dijadwalkan
                        </span>
                      ) : row.date && row.time ? (
                        <span className="inline-flex rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800">
                          Siap disimpan
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                          Belum diisi
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="border-t border-slate-100 bg-slate-50 px-6 py-4">
          {feedback && (
            <p
              className={`mb-3 rounded-xl border p-3 text-sm ${
                feedback.status === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-900"
              }`}
              role={feedback.status === "error" ? "alert" : "status"}
            >
              {feedback.message}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-600">
              Total pasangan: <strong>{rows.length}</strong> · Belum dijadwalkan: <strong>{unscheduledCount}</strong> · Siap disimpan sekarang: <strong>{readyToSaveRows.length}</strong>
            </p>
            <div className="flex items-center gap-2">
              <button className="min-h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={onClose} type="button">
                Tutup
              </button>
              <button
                className="min-h-10 rounded-xl bg-[#0d2d22] px-5 text-xs font-semibold text-white hover:bg-emerald-950 disabled:opacity-50"
                disabled={pending || readyToSaveRows.length === 0}
                onClick={handleSaveReadyRows}
                type="button"
              >
                {pending ? "Menyimpan jadwal..." : `Simpan ${readyToSaveRows.length} Jadwal Terisi`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}
