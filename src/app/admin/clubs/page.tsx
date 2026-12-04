import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import ClubList from "./_components/club-list";
import ClubSearch from "./_components/club-search";

type ClubsPageProps = {
  searchParams: Promise<{
    q?: string | string[];
    status?: string | string[];
    created?: string | string[];
  }>;
};

export default function ClubsPage({ searchParams }: ClubsPageProps) {
  return (
    <Suspense fallback={<ClubsPageLoading />}>
      <ClubsPageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ClubsPageContent({ searchParams }: ClubsPageProps) {
  await connection();
  const params = await searchParams;  
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const status = params.status === "active" || params.status === "inactive" ? params.status : "all";
  const created = params.created === "1";

  return (
    <div className="space-y-7">
      {created && (
        <p
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
          role="status"
        >
          Klub berhasil ditambahkan.
        </p>
      )}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">
            DATA & ORGANISASI
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Manajemen Klub
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Lihat klub yang terdaftar beserta status dan keterkaitannya dalam liga.
          </p>
        </div>
        <Link
          className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-xl bg-[#123d2e] px-4 text-sm font-semibold text-white transition hover:bg-[#0d3326] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 sm:self-auto"
          href="/admin/clubs/new"
        >
          <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24">
            <path d="M12 5v14 M5 12h14" />
          </svg>
          Tambah Klub
        </Link>
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/2 sm:p-5">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Daftar klub</h3>
            <p className="mt-1 text-xs text-slate-500">
              Cari berdasarkan nama klub atau kota.
            </p>
          </div>
          <ClubSearch query={query} status={status} />
        </div>

        <Suspense fallback={<ClubListLoading />}>
          <ClubList query={query} status={status} />
        </Suspense>
      </section>
    </div>
  );
}

function ClubsPageLoading() {
  return (
    <div className="space-y-6" role="status" aria-label="Memuat daftar klub">
      <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
      <div className="h-108 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}

function ClubListLoading() {
  return (
    <div className="space-y-3 py-2" role="status" aria-label="Memuat data klub">
      <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
      <div className="h-14 animate-pulse rounded-lg bg-slate-50" />
      <div className="h-14 animate-pulse rounded-lg bg-slate-50" />
    </div>
  ); 
}
