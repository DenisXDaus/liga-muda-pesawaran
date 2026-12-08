import Link from "next/link";
import { randomUUID } from "node:crypto";
import { Suspense } from "react";
import { connection } from "next/server";
import PlayerForm from "@/app/admin/players/_components/player-form";
import { getPlayerClubs } from "@/lib/dal/players";

export default function CoachNewPlayerPage() { return <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}><NewPlayer /></Suspense>; }
async function NewPlayer() { await connection(); const clubs = await getPlayerClubs(); return <div className="space-y-6"><div><Link className="text-sm font-semibold text-emerald-800" href="/coach/players">← Kembali ke pemain</Link><h1 className="mt-5 text-2xl font-semibold text-slate-900">Tambah Pemain</h1><p className="mt-2 text-sm text-slate-500">Pilih klub yang sedang ditugaskan kepada Anda. Biodata dapat disimpan tanpa akun Player.</p></div>{clubs.length ? <PlayerForm basePath="/coach/players" clubs={clubs} submissionId={randomUUID()} /> : <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900"><p className="font-semibold">Cakupan penugasan belum siap untuk menambah pemain.</p><p className="mt-1">Penugasan Coach harus memiliki tepat satu klub aktif dan minimal satu kategori usia aktif dengan rentang umur valid. Hubungi Admin untuk memeriksa penugasan dan kategori usia Anda.</p></div>}</div>; }
