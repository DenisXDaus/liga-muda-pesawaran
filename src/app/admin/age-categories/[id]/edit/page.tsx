import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import AgeCategoryForm from "../../_components/age-category-form";
import { getAgeCategoryById } from "@/lib/dal/age-categories";

export default function EditAgeCategoryPage({ params }: PageProps<"/admin/age-categories/[id]/edit">) {
  return <Suspense fallback={<div aria-label="Memuat kategori usia" className="h-96 animate-pulse rounded-2xl bg-white" role="status" />}><EditAgeCategoryContent params={params} /></Suspense>;
}

async function EditAgeCategoryContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const category = await getAgeCategoryById(id);
  if (!category) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link className="text-sm font-semibold text-emerald-800 hover:underline" href="/admin/age-categories">← Kembali ke kategori usia</Link>
        <p className="mt-5 text-[10px] font-bold tracking-[0.18em] text-emerald-800">DATA & ORGANISASI</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Edit Kategori Usia</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">Perbarui kode dan rentang umur resmi untuk kategori ini.</p>
      </div>
      <AgeCategoryForm category={category} />
    </div>
  );
}
