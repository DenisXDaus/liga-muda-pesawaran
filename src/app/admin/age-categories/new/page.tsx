import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import AgeCategoryForm from "../_components/age-category-form";
import { requireAdmin } from "@/lib/admin-auth";

export default function NewAgeCategoryPage() {
  return <Suspense fallback={<div aria-label="Memuat formulir kategori" className="h-96 animate-pulse rounded-2xl bg-white" role="status" />}><NewAgeCategoryContent /></Suspense>;
}

async function NewAgeCategoryContent() {
  await connection();
  await requireAdmin();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link className="text-sm font-semibold text-emerald-800 hover:underline" href="/admin/age-categories">← Kembali ke kategori usia</Link>
        <p className="mt-5 text-[10px] font-bold tracking-[0.18em] text-emerald-800">DATA & ORGANISASI</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Tambah Kategori Usia</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">Masukkan kode kategori dan rentang umur resmi. Rentang tidak dibuat otomatis dari kode.</p>
      </div>
      <AgeCategoryForm />
    </div>
  );
}
