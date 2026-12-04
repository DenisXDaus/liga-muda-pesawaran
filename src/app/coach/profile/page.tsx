import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import CoachProfileForm from "./profile-form";
import { getOwnCoachProfile } from "@/lib/dal/coaches";

export default function CoachProfilePage() {
  return <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}><CoachProfileContent /></Suspense>;
}

async function CoachProfileContent() {
  await connection();
  const profile = await getOwnCoachProfile();
  if (!profile) notFound();
  return <div className="space-y-6"><div><p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">AKUN COACH</p><h1 className="mt-1 text-2xl font-semibold text-slate-900">Profil saya</h1><p className="mt-2 text-sm text-slate-500">Perbarui nama, email, dan nomor telepon akun Anda.</p></div><CoachProfileForm profile={profile} /></div>;
}
