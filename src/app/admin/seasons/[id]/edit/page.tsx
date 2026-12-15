import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import SeasonForm from "../../_components/season-form";
import { getSeasonById } from "@/lib/dal/season-competitions";

export default function EditSeasonPage({ params }: PageProps<"/admin/seasons/[id]/edit">) {
  return <Suspense fallback={<EditLoading />}><EditSeason params={params} /></Suspense>;
}

async function EditSeason({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const season = await getSeasonById(id);
  if (!season) notFound();
  return <div className="space-y-6"><div><Link className="text-sm font-semibold text-emerald-800 hover:underline" href={`/admin/seasons/${id}`}>← Kembali ke detail musim</Link><h2 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">Edit musim</h2><p className="mt-2 text-sm text-slate-500">Periode musim yang telah memiliki kompetisi tidak dapat diubah untuk menjaga integritas data.</p></div><SeasonForm season={season} /></div>;
}

function EditLoading() {
  return <div aria-label="Memuat formulir musim" className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" role="status" />;
}
