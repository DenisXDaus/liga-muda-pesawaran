import { Suspense } from "react";
import { connection } from "next/server";
import { getAdminReferees } from "@/lib/dal/matches";
import { PENDING_MATCH_MIGRATION_MESSAGE } from "@/lib/match-rules";
import RefereeCreateForm from "./_components/referee-create-form";
import RefereeStatusControl from "./_components/referee-status-control";

export default function RefereesPage() {
  return <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white" />}><RefereeList /></Suspense>;
}

async function RefereeList() {
  await connection();
  const { referees, migrationRequired } = await getAdminReferees();
  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">ADMINISTRASI</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">Manajemen Wasit</h1>
        <p className="mt-1 text-sm text-slate-500">
          Satu role <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">REFEREE</code> dapat digunakan oleh satu atau beberapa akun operasional. Nama petugas lapangan spesifik ditetapkan pada setiap jadwal pertandingan; bila akun dipakai bersama, audit log mencatat akun yang melakukan aksi dan nama petugas yang ditetapkan (bukan verifikasi identitas fisik individu).
        </p>
      </div>
      {migrationRequired && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="alert">
          {PENDING_MATCH_MIGRATION_MESSAGE} Jalankan <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">pnpm exec prisma migrate deploy</code> untuk mengaktifkan akun Wasit.
        </p>
      )}
      <RefereeCreateForm />
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {referees.length === 0 ? <p className="p-10 text-center text-sm text-slate-500">Belum ada akun Wasit.</p> : (
          <div className="divide-y divide-slate-100">
            {referees.map((referee) => (
              <article className="grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5" key={referee.id}>
                <div><p className="font-semibold text-slate-900">{referee.fullName}</p><p className="mt-1 text-xs text-slate-500">{referee.email}</p></div>
                <RefereeStatusControl refereeId={referee.id} isActive={referee.isActive} />
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
