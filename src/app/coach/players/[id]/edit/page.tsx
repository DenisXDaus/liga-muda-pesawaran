import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import PlayerForm from "@/app/admin/players/_components/player-form";
import { getPlayerById, getPlayerClubs } from "@/lib/dal/players";

export default function CoachEditPlayerPage({ params }: PageProps<"/coach/players/[id]/edit">) { return <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}><EditPlayer params={params} /></Suspense>; }
async function EditPlayer({ params }: { params: Promise<{ id: string }> }) { await connection(); const { id } = await params; const [player, clubs] = await Promise.all([getPlayerById(id), getPlayerClubs()]); if (!player) notFound(); return <div className="space-y-6"><div><Link className="text-sm font-semibold text-emerald-800" href={`/coach/players/${id}`}>← Detail pemain</Link><h1 className="mt-5 text-2xl font-semibold text-slate-900">Edit biodata</h1></div><PlayerForm basePath="/coach/players" documentMode="coach" documents={player.documents} clubs={clubs} player={{ id, fullName: player.fullName, clubId: player.clubId, birthDate: player.birthDate, photoUrl: player.photoUrl, position: player.position, jerseyNumber: player.jerseyNumber, nis: player.nis, nisn: player.nisn, school: player.school, address: player.address, guardianName: player.guardianName, guardianPhone: player.guardianPhone }} /></div>; }
