import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import SeasonForm from "../_components/season-form";

export default function NewSeasonPage() {
  return <Suspense fallback={<FormLoading />}><NewSeasonContent /></Suspense>;
}

async function NewSeasonContent() {
  await connection();
  return <div className="space-y-6">
    <div><Link className="text-sm font-semibold text-emerald-800 hover:underline" href="/admin/seasons">← Kembali ke musim</Link><h2 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">Tambah musim</h2><p className="mt-2 text-sm text-slate-500">Tentukan rentang periode penyelenggaraan dengan tahun yang konsisten.</p></div>
    <SeasonForm />
  </div>;
}

function FormLoading() {
  return <div aria-label="Memuat formulir musim" className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" role="status" />;
}
