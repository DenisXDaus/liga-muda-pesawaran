import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { getCompetitionById, getCompetitionFormOptions } from "@/lib/dal/season-competitions";
import CompetitionForm from "../../_components/competition-form";

export default function EditCompetitionPage({ params }: PageProps<"/admin/competitions/[id]/edit">) {
  return <Suspense fallback={<EditLoading />}><EditCompetition params={params} /></Suspense>;
}

async function EditCompetition({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const [competition, options] = await Promise.all([getCompetitionById(id), getCompetitionFormOptions(id)]);
  if (!competition || !options.current) notFound();
  return <div className="space-y-6"><div><Link className="text-sm font-semibold text-emerald-800 hover:underline" href={`/admin/competitions/${id}`}>← Kembali ke detail kompetisi</Link><h2 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">Edit kompetisi</h2><p className="mt-2 text-sm text-slate-500">Musim dan kategori tidak dapat diganti setelah kompetisi memiliki peserta atau riwayat.</p></div><CompetitionForm competition={competition} options={options} /></div>;
}

function EditLoading() {
  return <div aria-label="Memuat formulir kompetisi" className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" role="status" />;
}
