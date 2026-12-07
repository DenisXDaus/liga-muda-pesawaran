import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import AgeCategoryActions from "./_components/age-category-actions";
import { getAgeCategories } from "@/lib/dal/age-categories";
import { isAssignableAgeCategory } from "@/lib/coach-age-category-rules";

export default function AgeCategoriesPage({ searchParams }: PageProps<"/admin/age-categories">) {
  return <Suspense fallback={<AgeCategoriesLoading />}><AgeCategoryList searchParams={searchParams} /></Suspense>;
}

async function AgeCategoryList({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; created?: string; updated?: string }> }) {
  await connection();
  const { q, status: requestedStatus, created, updated } = await searchParams;
  const status = requestedStatus === "active" || requestedStatus === "inactive" ? requestedStatus : "all";
  const categories = await getAgeCategories(q, status);
  const search = q?.trim().slice(0, 100) ?? "";

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">DATA & ORGANISASI</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Manajemen Kategori Usia</h2>
          <p className="mt-2 text-sm text-slate-500">Kelola kode kategori dan rentang umur resmi untuk penugasan Coach dan kompetisi.</p>
        </div>
        <Link className="rounded-xl bg-[#123d2e] px-4 py-3 text-center text-sm font-semibold text-white" href="/admin/age-categories/new">Tambah Kategori</Link>
      </div>

      {created === "1" && <Feedback>Berhasil menambahkan kategori usia.</Feedback>}
      {updated === "1" && <Feedback>Perubahan kategori usia berhasil disimpan.</Feedback>}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <form action="/admin/age-categories" className="mb-5 flex flex-col gap-2 border-b border-slate-100 pb-5 sm:flex-row">
          <label className="sr-only" htmlFor="category-search">Cari nama atau kode kategori</label>
          <input className="min-h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none focus:border-emerald-700 focus:bg-white" defaultValue={search} id="category-search" maxLength={100} name="q" placeholder="Cari nama atau kode kategori" />
          <label className="sr-only" htmlFor="category-status">Filter status</label>
          <select className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm" defaultValue={status} id="category-status" name="status">
            <option value="all">Semua status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>
          <button className="rounded-xl bg-[#123d2e] px-5 py-3 text-sm font-semibold text-white" type="submit">Cari</button>
        </form>

        {categories.length === 0 ? (
          <div className="flex min-h-52 flex-col items-center justify-center px-4 text-center">
            <p className="text-sm font-semibold text-slate-800">{search || status !== "all" ? "Kategori tidak ditemukan" : "Belum ada kategori usia"}</p>
            <p className="mt-1 max-w-md text-xs leading-5 text-slate-500">{search || status !== "all" ? "Ubah kata pencarian atau filter status." : "Tambahkan kategori beserta rentang umur resmi sebelum menggunakannya pada assignment Coach."}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {categories.map((category) => {
              const assignable = isAssignableAgeCategory(category);
              return (
                <article className="grid gap-4 rounded-2xl border border-slate-100 p-4 sm:p-5 md:grid-cols-[minmax(0,1.3fr)_minmax(8rem,0.8fr)_minmax(9rem,0.8fr)_minmax(12rem,1.2fr)] md:items-center" key={category.id}>
                  <div className="min-w-0">
                    <p className="break-words font-semibold text-slate-900">{category.name}</p>
                    <p className="mt-1 text-xs text-slate-500">{category.code ? `Kode ${category.code}` : "Kode belum diisi"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 md:hidden">Rentang umur</p>
                    <p className="mt-1 text-sm font-medium text-slate-700 md:mt-0">{category.minAge}–{category.maxAge} tahun</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${category.isActive ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{category.isActive ? "Aktif" : "Nonaktif"}</span>
                    {category.isActive && !assignable && <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">Data belum valid</span>}
                    <span className="text-xs text-slate-500">{category._count.assignments} assignment · {category._count.competitions} kompetisi</span>
                  </div>
                  <div className="md:justify-self-end">
                    <AgeCategoryActions id={category.id} isActive={category.isActive} />
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function Feedback({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{children}</p>;
}

function AgeCategoriesLoading() {
  return <div aria-label="Memuat kategori usia" className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" role="status" />;
}
