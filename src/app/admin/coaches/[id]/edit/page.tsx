import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import CoachForm from "../../_components/coach-form";
import { getActiveClubOptions, getCoachById } from "@/lib/dal/coaches";

export default function EditCoachPage({ params }: PageProps<"/admin/coaches/[id]/edit">) { return <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}><EditCoach params={params} /></Suspense>; }
async function EditCoach({ params }: { params: Promise<{ id: string }> }) {
  await connection(); const { id } = await params; const [coach, clubs] = await Promise.all([getCoachById(id), getActiveClubOptions()]); if (!coach) notFound();
  const current = coach.assignments.find((item) => !item.endedAt);
  return <div className="space-y-6"><div><Link className="text-sm font-semibold text-emerald-800 hover:underline" href={`/admin/coaches/${id}`}>← Detail Coach</Link><h2 className="mt-5 text-2xl font-semibold text-slate-900">Edit Coach</h2><p className="mt-2 text-sm text-slate-500">Perbarui profil dan penugasan Coach.</p></div><CoachForm clubs={clubs} coach={{ id: coach.id, fullName: coach.user.fullName, email: coach.user.email, phone: coach.phone, clubId: current?.club.id ?? "", assignmentRole: current?.role ?? "ASSISTANT_COACH" }} /></div>;
}
