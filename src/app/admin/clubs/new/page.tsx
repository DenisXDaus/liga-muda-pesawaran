import Link from "next/link";
import { Suspense } from "react";
import ClubForm from "../_components/club-form";
import { requireAdmin } from "@/lib/admin-auth";
import { connection } from "next/server";

export default function NewClubPage() {
  return (
    <Suspense fallback={<NewClubLoading />}>
      <NewClubContent />
    </Suspense>
  );
}

async function NewClubContent() {
  await connection();
  await requireAdmin();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-emerald-900"
          href="/admin/clubs"
        >
          <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24">
            <path d="m15 18-6-6 6-6 M9 12h12" />
          </svg>
          Kembali ke daftar klub
        </Link>
        <p className="mt-6 text-[10px] font-bold tracking-[0.18em] text-emerald-800">
          DATA & ORGANISASI
        </p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Tambah Klub
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Lengkapi informasi dasar klub untuk menambahkannya ke daftar Liga Muda Pesawaran.
        </p>
      </div>

      <ClubForm />
    </div>
  );
}

function NewClubLoading() {
  return (
    <div className="mx-auto max-w-4xl space-y-5" role="status" aria-label="Memuat formulir klub">
      <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
      <div className="h-136 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}
