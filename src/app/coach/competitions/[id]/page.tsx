import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { CompetitionStatus, CompetitionPlayerStatus, RegistrationStatus } from "@/generated/prisma/enums";
import { getCoachCompetitionDetail, getCoachCompetitionPlayers } from "@/lib/dal/coach-competition-registration";
import CompetitionRegistrationForm from "../_components/competition-registration-form";

export default function CoachCompetitionDetailPage({ params, searchParams }: PageProps<"/coach/competitions/[id]">) {
  return <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}><CompetitionDetail params={params} searchParams={searchParams} /></Suspense>;
}

async function CompetitionDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string; filter?: string }>;
}) {
  await connection();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [competition, playerData] = await Promise.all([
    getCoachCompetitionDetail(id),
    getCoachCompetitionPlayers(id, query.q, query.filter === "eligible" || query.filter === "ineligible" ? query.filter : "all"),
  ]);
  if (!competition) notFound();
  const search = query.q?.trim().slice(0, 100) ?? "";
  const filter = query.filter === "eligible" || query.filter === "ineligible" ? query.filter : "all";

  return (
    <div className="space-y-6">
      <div>
        <Link className="text-sm font-semibold text-emerald-800" href="/coach/competitions">← Daftar kompetisi</Link>
        <p className="mt-4 text-[10px] font-bold tracking-[0.18em] text-emerald-800">DETAIL PENDAFTARAN</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">{competition.name}</h1>
        <p className="mt-2 text-sm text-slate-500">
          {competition.season.name} · {competition.ageCategory.name} · {competition.ageCategory.minAge}–{competition.ageCategory.maxAge} tahun
        </p>
      </div>

      <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 xl:grid-cols-4">
        <Summary label="Klub" value={competition.club.name} />
        <Summary label="Musim" value={competition.season.name} />
        <Summary label="Status kompetisi" value={competitionStatusLabel(competition.status)} />
        <Summary label="Periode pendaftaran" value={formatPeriod(competition.registrationStartAt, competition.registrationEndAt)} />
        {competition.description && <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700 sm:col-span-2 xl:col-span-4">{competition.description}</p>}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">Status pendaftaran klub</h2>
            {competition.clubEntry ? (
              <p className="mt-1 text-sm text-slate-500">Didaftarkan {formatDate(competition.clubEntry.registeredAt)}</p>
            ) : (
              <p className="mt-1 text-sm text-slate-500">Klub belum diajukan pada kompetisi ini.</p>
            )}
          </div>
          {competition.clubEntry && (
            <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${competition.clubEntry.status === RegistrationStatus.APPROVED ? "bg-emerald-50 text-emerald-800" : competition.clubEntry.status === RegistrationStatus.REJECTED ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"}`}>
              {clubStatusLabel(competition.clubEntry.status)}
            </span>
          )}
        </div>
        {competition.clubEntry?.rejectionReason && (
          <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            Alasan penolakan: {competition.clubEntry.rejectionReason}
          </p>
        )}
        {!competition.registrationOpen && (
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            Pendaftaran belum dibuka atau sudah ditutup. Kompetisi harus berstatus Pendaftaran pada periode yang ditentukan.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Pilih pemain</h2>
            <p className="mt-1 text-sm text-slate-500">Hanya pemain dari klub penugasan yang aktif dan memenuhi biodata serta dokumen.</p>
          </div>
        </div>
        <form action={`/coach/competitions/${id}`} className="mt-4 grid gap-2 border-b border-slate-100 pb-4 sm:grid-cols-[1fr_180px_auto]">
          <label className="sr-only" htmlFor="q">Cari pemain</label>
          <input className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm" defaultValue={search} id="q" maxLength={100} name="q" placeholder="Cari nama, posisi, atau sekolah" />
          <label className="sr-only" htmlFor="filter">Filter pemain</label>
          <select className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm" defaultValue={filter} id="filter" name="filter">
            <option value="all">Semua pemain</option>
            <option value="eligible">Memenuhi syarat</option>
            <option value="ineligible">Belum memenuhi</option>
          </select>
          <button className="min-h-11 rounded-xl bg-[#123d2e] px-4 text-sm font-semibold text-white" type="submit">Terapkan</button>
        </form>
        <div className="mt-4">
          <CompetitionRegistrationForm competitionId={id} open={playerData.open} players={playerData.players} />
        </div>
      </section>

      {competition.clubEntry?.players && competition.clubEntry.players.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Pemain yang diajukan</h2>
          <div className="mt-4 divide-y divide-slate-100">
            {competition.clubEntry.players.map((player) => (
              <article className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between" key={player.id}>
                <div>
                  <p className="font-semibold text-slate-900">{player.playerProfile.fullName}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {player.ageAtRegistration} tahun saat daftar{player.jerseyNumber ? ` · #${player.jerseyNumber}` : ""}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {playerStatusLabel(player.status)}
                  </span>
                  {player.rejectionReason && <p className="mt-1 max-w-sm text-xs text-rose-700">{player.rejectionReason}</p>}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-sm font-semibold text-slate-900">{value}</p></div>;
}
function formatDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" }).format(value);
}
function formatPeriod(start: Date | null, end: Date | null) {
  if (!start && !end) return "Tanpa batas";
  const format = (value: Date) => new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" }).format(value);
  return `${start ? format(start) : "Tidak ditentukan"} – ${end ? format(end) : "Tidak ditentukan"}`;
}
function competitionStatusLabel(status: CompetitionStatus) {
  return status === CompetitionStatus.REGISTRATION ? "Pendaftaran" : status === CompetitionStatus.ACTIVE ? "Aktif" : status === CompetitionStatus.COMPLETED ? "Selesai" : status === CompetitionStatus.CANCELLED ? "Dibatalkan" : "Draf";
}
function clubStatusLabel(status: RegistrationStatus) {
  return status === RegistrationStatus.APPROVED ? "Disetujui" : status === RegistrationStatus.REJECTED ? "Ditolak" : status === RegistrationStatus.WITHDRAWN ? "Ditarik" : "Menunggu";
}
function playerStatusLabel(status: CompetitionPlayerStatus) {
  return status === CompetitionPlayerStatus.PENDING ? "Menunggu" : status === CompetitionPlayerStatus.APPROVED ? "Disetujui" : status === CompetitionPlayerStatus.REJECTED ? "Ditolak" : status === CompetitionPlayerStatus.ACTIVE ? "Aktif" : status === CompetitionPlayerStatus.SUSPENDED ? "Ditangguhkan" : "Ditarik";
}
