import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SeasonStatus } from "@/generated/prisma/enums";
import { getSeasons } from "@/lib/dal/season-competitions";

const seasonLabels: Record<SeasonStatus, string> = {
  PLANNED: "Direncanakan",
  ACTIVE: "Aktif",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export default function SeasonsPage({ searchParams }: PageProps<"/admin/seasons">) {
  return <Suspense fallback={<SeasonsLoading />}><SeasonList searchParams={searchParams} /></Suspense>;
}

async function SeasonList({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; created?: string; updated?: string }> }) {
  await connection();
  const { q, status: requestedStatus, created, updated } = await searchParams;
  const status = Object.values(SeasonStatus).includes(requestedStatus as SeasonStatus) ? requestedStatus as SeasonStatus : "ALL";
  const query = q?.trim().slice(0, 100) ?? "";
  const seasons = await getSeasons(query, status);
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">MUSIM KOMPETISI</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Manajemen Musim</h2>
          <p className="mt-2 text-sm text-slate-500">Atur periode liga dan pertahankan keterkaitannya dengan kompetisi serta registrasi historis.</p>
        </div>
        <Link className="rounded-xl bg-[#123d2e] px-4 py-3 text-center text-sm font-semibold text-white" href="/admin/seasons/new">Tambah musim</Link>
      </div>
      {created === "1" && <Feedback>Musim berhasil ditambahkan.</Feedback>}
      {updated === "1" && <Feedback>Perubahan musim berhasil disimpan.</Feedback>}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <form action="/admin/seasons" className="mb-5 flex flex-col gap-2 border-b border-slate-100 pb-5 sm:flex-row">
          <label className="sr-only" htmlFor="season-search">Cari nama musim</label>
          <input className="min-h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none focus:border-emerald-700 focus:bg-white" defaultValue={query} id="season-search" maxLength={100} name="q" placeholder="Cari nama periode" />
          <label className="sr-only" htmlFor="season-status">Filter status</label>
          <select className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm" defaultValue={status} id="season-status" name="status">
            <option value="ALL">Semua status</option>
            {Object.values(SeasonStatus).map((value) => <option key={value} value={value}>{seasonLabels[value]}</option>)}
          </select>
          <button className="rounded-xl bg-[#123d2e] px-5 py-3 text-sm font-semibold text-white" type="submit">Cari</button>
        </form>
        {seasons.length === 0 ? (
          <EmptyState filtered={Boolean(query) || status !== "ALL"} />
        ) : (
          <div className="space-y-3">
            {seasons.map((season) => (
              <article className="grid gap-4 rounded-2xl border border-slate-100 p-4 sm:p-5 md:grid-cols-[minmax(0,1.3fr)_minmax(8rem,0.8fr)_minmax(10rem,0.8fr)_auto] md:items-center" key={season.id}>
                <div className="min-w-0">
                  <Link className="break-words font-semibold text-slate-900 hover:text-emerald-800" href={`/admin/seasons/${season.id}`}>{season.name}</Link>
                  <p className="mt-1 text-xs text-slate-500">Tahun mulai {season.year} · {formatDate(season.startDate)} – {formatDate(season.endDate)}</p>
                </div>
                <span className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${season.status === SeasonStatus.ACTIVE ? "bg-emerald-50 text-emerald-800" : season.status === SeasonStatus.COMPLETED ? "bg-slate-100 text-slate-600" : season.status === SeasonStatus.CANCELLED ? "bg-rose-50 text-rose-700" : "bg-sky-50 text-sky-800"}`}>{seasonLabels[season.status]}</span>
                <p className="text-xs text-slate-600">{season._count.competitions} kompetisi · {season._count.registrations} registrasi pemain</p>
                <Link className="rounded-lg border border-slate-200 px-3 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50" href={`/admin/seasons/${season.id}`}>Lihat detail</Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

function Feedback({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{children}</p>;
}

function EmptyState({ filtered }: { filtered: boolean }) {
  return <div className="flex min-h-52 flex-col items-center justify-center px-4 text-center"><p className="text-sm font-semibold text-slate-800">{filtered ? "Musim tidak ditemukan" : "Belum ada musim"}</p><p className="mt-1 max-w-md text-xs leading-5 text-slate-500">{filtered ? "Ubah kata pencarian atau filter status." : "Tambahkan periode musim resmi untuk mulai mengelola kompetisi."}</p></div>;
}

function SeasonsLoading() {
  return <div aria-label="Memuat musim" className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" role="status" />;
}
