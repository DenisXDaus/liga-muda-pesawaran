import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import PlayerForm from "../../_components/player-form";
import { getPlayerById, getPlayerClubs } from "@/lib/dal/players";

export default function EditPlayerPage({ params }: PageProps<"/admin/players/[id]/edit">) { return <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}><EditPlayer params={params} /></Suspense>; }
async function EditPlayer({ params }: { params: Promise<{ id: string }> }) {
  await connection(); const { id } = await params; const [player, clubs] = await Promise.all([getPlayerById(id), getPlayerClubs({ includeInactive: true })]); if (!player) notFound();
  return <div className="space-y-6"><div><Link className="text-sm font-semibold text-emerald-800 hover:underline" href={`/admin/players/${id}`}>← Detail Pemain</Link><h2 className="mt-5 text-2xl font-semibold text-slate-900">Edit biodata pemain</h2></div><PlayerForm clubs={clubs} documents={player.documents} player={{ id: player.id, fullName: player.fullName, clubId: player.clubId, birthDate: player.birthDate, photoUrl: player.photoUrl, position: player.position, jerseyNumber: player.jerseyNumber, nis: player.nis, nisn: player.nisn, school: player.school, address: player.address, guardianName: player.guardianName, guardianPhone: player.guardianPhone }} /></div>;
}
