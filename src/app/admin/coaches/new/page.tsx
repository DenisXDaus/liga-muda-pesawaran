import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import CoachForm from "../_components/coach-form";
import { getActiveClubOptions, getCoachAgeCategories } from "@/lib/dal/coaches";

export default function NewCoachPage() { return <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}><NewCoach /></Suspense>; }
async function NewCoach() {
  await connection();
  const [clubs, ageCategories] = await Promise.all([getActiveClubOptions(), getCoachAgeCategories()]);
  return <div className="space-y-6"><div><Link className="text-sm font-semibold text-emerald-800 hover:underline" href="/admin/coaches">← Manajemen Coach</Link><p className="mt-5 text-[10px] font-bold tracking-[0.18em] text-emerald-800">AKUN & PENUGASAN</p><h2 className="mt-1 text-2xl font-semibold text-slate-900">Tambah Coach</h2><p className="mt-2 text-sm text-slate-500">Buat akun Coach secara manual dan hubungkan dengan klub.</p></div>{clubs.length ? <CoachForm ageCategories={ageCategories} clubs={clubs} /> : <p className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">Belum ada klub aktif yang bisa menerima penugasan.</p>}</div>;
}
