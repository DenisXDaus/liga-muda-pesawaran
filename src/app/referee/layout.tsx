import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import RefereeSignOutButton from "@/components/referee/referee-sign-out-button";
import { requireReferee } from "@/lib/referee-auth";

export default function RefereeLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-50">
          <p className="text-sm text-slate-600">Memeriksa akses Wasit...</p>
        </main>
      }
    >
      <AuthorizedReferee>{children}</AuthorizedReferee>
    </Suspense>
  );
}

async function AuthorizedReferee({ children }: { children: ReactNode }) {
  await connection();
  const referee = await requireReferee();

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-[#123d2e] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-lime-300">LIGA MUDA PESAWARAN</p>
            <p className="mt-1 font-semibold">Portal Wasit</p>
          </div>
          <div className="flex items-center gap-3">
            <p className="max-w-48 truncate text-sm text-emerald-100">{referee.name || "Wasit"}</p>
            <RefereeSignOutButton />
          </div>
        </div>
        <nav aria-label="Navigasi Wasit" className="mx-auto max-w-6xl px-5 pb-3">
          <Link className="inline-flex rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold hover:bg-white/20" href="/referee">
            Pertandingan saya
          </Link>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-7">{children}</main>
    </div>
  );
}
