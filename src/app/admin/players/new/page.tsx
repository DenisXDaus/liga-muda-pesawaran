import Link from "next/link";
import { randomUUID } from "node:crypto";
import { Suspense } from "react";
import { connection } from "next/server";
import PlayerForm from "../_components/player-form";
import { getPlayerClubs } from "@/lib/dal/players";

export default function NewPlayerPage() { return <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}><NewPlayer /></Suspense>; }
async function NewPlayer() {
  await connection(); const clubs = await getPlayerClubs();
  return <div className="space-y-6"><div><Link className="text-sm font-semibold text-emerald-800 hover:underline" href="/admin/players">← Manajemen Pemain</Link><p className="mt-5 text-[10px] font-bold tracking-[0.18em] text-emerald-800">BIODATA</p><h2 className="mt-1 text-2xl font-semibold text-slate-900">Tambah Pemain</h2><p className="mt-2 text-sm text-slate-500">Biodata dapat disimpan tanpa akun. Jika pemain belum memiliki email, akun Player bisa dibuat nanti dari halaman detail setelah email tersedia.</p></div>{clubs.length ? <PlayerForm clubs={clubs} submissionId={randomUUID()} /> : <p className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">Belum ada klub aktif yang dapat dipilih.</p>}</div>;
}
