import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getCompetitionFormOptions } from "@/lib/dal/season-competitions";
import CompetitionForm from "../_components/competition-form";

export default function NewCompetitionPage({ searchParams }: PageProps<"/admin/competitions/new">) {
  return <Suspense fallback={<FormLoading />}><NewCompetition searchParams={searchParams} /></Suspense>;
}

async function NewCompetition({ searchParams }: { searchParams: Promise<{ seasonId?: string }> }) {
  await connection();
  const [{ seasonId }, options] = await Promise.all([searchParams, getCompetitionFormOptions()]);
  return <div className="space-y-6"><div><Link className="text-sm font-semibold text-emerald-800 hover:underline" href="/admin/competitions">← Kembali ke kompetisi</Link><h2 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">Tambah kompetisi</h2><p className="mt-2 text-sm text-slate-500">Tautkan kompetisi ke satu musim dan kategori usia resmi yang aktif dan valid.</p></div><CompetitionForm defaultSeasonId={seasonId} options={options} /></div>;
}

function FormLoading() {
  return <div aria-label="Memuat formulir kompetisi" className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" role="status" />;
}
