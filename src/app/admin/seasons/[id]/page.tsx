import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { SeasonStatus } from "@/generated/prisma/enums";
import { getSeasonById } from "@/lib/dal/season-competitions";
import SeasonActions from "@/app/admin/competitions/_components/season-actions";

const seasonLabels: Record<SeasonStatus, string> = { PLANNED: "Direncanakan", ACTIVE: "Aktif", COMPLETED: "Selesai", CANCELLED: "Dibatalkan" };

export default function SeasonDetailPage({ params, searchParams }: PageProps<"/admin/seasons/[id]">) {
  return <Suspense fallback={<DetailLoading />}><SeasonDetail params={params} searchParams={searchParams} /></Suspense>;
}

async function SeasonDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; updated?: string }> }) {
  await connection();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const season = await getSeasonById(id);
  if (!season) notFound();
  const hasRelations = season.competitions.length > 0 || season._count.registrations > 0;
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <Link className="text-sm font-semibold text-emerald-800 hover:underline" href="/admin/seasons">← Kembali ke musim</Link>
          <p className="mt-4 text-[10px] font-bold tracking-[0.18em] text-emerald-800">DETAIL MUSIM</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{season.name}</h2>
          <p className="mt-2 text-sm text-slate-500">Tahun {season.year} · {formatDate(season.startDate)} – {formatDate(season.endDate)}</p>
        </div>
        <Link className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50" href={`/admin/seasons/${season.id}/edit`}>Edit musim</Link>
      </div>
      {query.created === "1" && <Feedback>Musim berhasil dibuat.</Feedback>}
      {query.updated === "1" && <Feedback>Perubahan musim berhasil disimpan.</Feedback>}
      <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-3 sm:p-6">
        <Summary label="Status" value={seasonLabels[season.status]} />
        <Summary label="Kompetisi" value={String(season.competitions.length)} />
        <Summary label="Registrasi pemain" value={String(season._count.registrations)} />
        <div className="sm:col-span-3"><SeasonActions hasRelations={hasRelations} id={season.id} status={season.status} /></div>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h3 className="text-lg font-semibold text-slate-900">Kompetisi dalam musim</h3><p className="mt-1 text-sm text-slate-500">Kompetisi yang tersimpan pada periode ini.</p></div><Link className="rounded-xl bg-[#123d2e] px-4 py-2.5 text-center text-sm font-semibold text-white" href={`/admin/competitions/new?seasonId=${season.id}`}>Tambah kompetisi</Link></div>
        {season.competitions.length === 0 ? <p className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">Belum ada kompetisi dalam musim ini.</p> : (
          <div className="mt-5 space-y-3">{season.competitions.map((competition) => <article className="flex flex-col justify-between gap-3 rounded-xl border border-slate-100 p-4 sm:flex-row sm:items-center" key={competition.id}><div><Link className="font-semibold text-slate-900 hover:text-emerald-800" href={`/admin/competitions/${competition.id}`}>{competition.name}</Link><p className="mt-1 text-xs text-slate-500">{competition.ageCategory.name} · {competition.ageCategory.code} · {competition._count.clubs} klub · {competition._count.players} pemain</p></div><Link className="rounded-lg border border-slate-200 px-3 py-2 text-center text-xs font-semibold text-slate-700" href={`/admin/competitions/${competition.id}`}>Lihat kompetisi</Link></article>)}</div>
        )}
      </section>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 font-semibold text-slate-900">{value}</p></div>;
}
function Feedback({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{children}</p>;
}
function formatDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}
function DetailLoading() {
  return <div aria-label="Memuat detail musim" className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" role="status" />;
}
