import { Suspense } from "react";
import { connection } from "next/server";
import PlayerProfileForm from "@/app/player/_components/player-profile-form";
import { getPlayerPortalProfile } from "@/app/player/_components/player-portal-data";
import PlayerPortalShell from "@/components/player/player-portal-shell";

export default function EditOwnPlayerProfilePage() {
  return <Suspense fallback={<div className="min-h-80 animate-pulse rounded-3xl bg-slate-200" />}><ProfileEditor /></Suspense>;
}

async function ProfileEditor() {
  await connection();
  const profile = await getPlayerPortalProfile();
  return <PlayerPortalShell name={profile.fullName} email={profile.accountEmail} clubName={profile.club.name}>
    <section className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <p className="text-xs font-semibold tracking-[0.12em] text-emerald-800">BIODATA PEMAIN</p>
      <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Edit biodata</h2>
      <p className="mb-6 mt-2 text-sm leading-6 text-slate-600">Perbarui informasi diri. Data klub dan status administratif tetap dikelola petugas.</p>
      <PlayerProfileForm profile={profile} />
    </section>
  </PlayerPortalShell>;
}
