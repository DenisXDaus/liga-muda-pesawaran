import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { CompetitionStatus } from "@/generated/prisma/enums";
import { getCompetitions, getSeasons } from "@/lib/dal/season-competitions";

const competitionLabels: Record<CompetitionStatus, string> = {
  DRAFT: "Draf",
  REGISTRATION: "Pendaftaran",
  ACTIVE: "Aktif",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export default function CompetitionsPage({ searchParams }: PageProps<"/admin/competitions">) {
  return <Suspense fallback={<CompetitionsLoading />}><CompetitionList searchParams={searchParams} /></Suspense>;
}

async function CompetitionList({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; seasonId?: string; created?: string; updated?: string }> }) {
  await connection();
  const { q, status: requestedStatus, seasonId, created, updated } = await searchParams;
  const status = Object.values(CompetitionStatus).includes(requestedStatus as CompetitionStatus) ? requestedStatus as CompetitionStatus : "ALL";
  const query = q?.trim().slice(0, 100) ?? "";
  const [competitions, seasons] = await Promise.all([getCompetitions(query, status, seasonId), getSeasons()]);
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">MUSIM KOMPETISI</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Manajemen Kompetisi</h2>
          <p className="mt-2 text-sm text-slate-500">Kelola kompetisi berdasarkan musim dan kategori usia, termasuk keikutsertaan klub dan pemain.</p>
        </div>
        <Link className="rounded-xl bg-[#123d2e] px-4 py-3 text-center text-sm font-semibold text-white" href="/admin/competitions/new">Tambah kompetisi</Link>
      </div>
      {created === "1" && <Feedback>Kompetisi berhasil ditambahkan.</Feedback>}
      {updated === "1" && <Feedback>Perubahan kompetisi berhasil disimpan.</Feedback>}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <form action="/admin/competitions" className="mb-5 grid gap-2 border-b border-slate-100 pb-5 sm:grid-cols-2 lg:grid-cols-[minmax(12rem,1fr)_12rem_16rem_auto]">
          <label className="sr-only" htmlFor="competition-search">Cari kompetisi</label>
          <input className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none focus:border-emerald-700 focus:bg-white" defaultValue={query} id="competition-search" maxLength={100} name="q" placeholder="Cari nama, musim, kategori" />
          <label className="sr-only" htmlFor="competition-status">Filter status</label>
          <select className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm" defaultValue={status} id="competition-status" name="status">
            <option value="ALL">Semua status</option>
            {Object.values(CompetitionStatus).map((value) => <option key={value} value={value}>{competitionLabels[value]}</option>)}
          </select>
          <label className="sr-only" htmlFor="competition-season">Filter musim</label>
          <select className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm" defaultValue={seasonId ?? ""} id="competition-season" name="seasonId">
            <option value="">Semua musim</option>
            {seasons.map((season) => <option key={season.id} value={season.id}>{season.name} · {season.year}</option>)}
          </select>
          <button className="rounded-xl bg-[#123d2e] px-5 py-3 text-sm font-semibold text-white" type="submit">Cari</button>
        </form>
        {competitions.length === 0 ? <EmptyState filtered={Boolean(query || seasonId || status !== "ALL")} /> : (
          <div className="space-y-3">
            {competitions.map((competition) => (
              <article className="grid gap-4 rounded-2xl border border-slate-100 p-4 sm:p-5 md:grid-cols-[minmax(0,1.3fr)_minmax(10rem,0.9fr)_minmax(8rem,0.7fr)_auto] md:items-center" key={competition.id}>
                <div className="min-w-0">
                  <Link className="break-words font-semibold text-slate-900 hover:text-emerald-800" href={`/admin/competitions/${competition.id}`}>{competition.name}</Link>
                  <p className="mt-1 text-xs text-slate-500">{competition.season.name} · {competition.ageCategory.name} ({competition.ageCategory.minAge}–{competition.ageCategory.maxAge})</p>
                  <p className="mt-1 text-xs text-slate-500">{competition.matchSystem === "DOUBLE_ROUND_ROBIN" ? "Kandang dan tandang" : "Sistem belum dikenali"} · {competition._count.clubs} klub · {competition._count.players} pemain</p>
                </div>
                <span className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${competition.status === CompetitionStatus.ACTIVE ? "bg-emerald-50 text-emerald-800" : competition.status === CompetitionStatus.CANCELLED ? "bg-rose-50 text-rose-700" : competition.status === CompetitionStatus.COMPLETED ? "bg-slate-100 text-slate-600" : "bg-sky-50 text-sky-800"}`}>{competitionLabels[competition.status]}</span>
                <p className="text-xs text-slate-600">{formatRegistrationPeriod(competition.registrationStartAt, competition.registrationEndAt)}</p>
                <Link className="rounded-lg border border-slate-200 px-3 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50" href={`/admin/competitions/${competition.id}`}>Lihat detail</Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function formatRegistrationPeriod(start: Date | null, end: Date | null) {
  if (!start && !end) return "Periode pendaftaran tidak dibatasi tanggal";
  const format = (date: Date) => new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" }).format(date);
  return `${start ? format(start) : "Tanpa tanggal mulai"} – ${end ? format(end) : "Tanpa tanggal akhir"}`;
}
function Feedback({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{children}</p>;
}
function EmptyState({ filtered }: { filtered: boolean }) {
  return <div className="flex min-h-52 flex-col items-center justify-center px-4 text-center"><p className="text-sm font-semibold text-slate-800">{filtered ? "Kompetisi tidak ditemukan" : "Belum ada kompetisi"}</p><p className="mt-1 max-w-md text-xs leading-5 text-slate-500">{filtered ? "Ubah pencarian atau filter musim/status." : "Tambahkan kompetisi pada musim dan kategori usia yang valid."}</p></div>;
}
function CompetitionsLoading() {
  return <div aria-label="Memuat kompetisi" className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" role="status" />;
}
