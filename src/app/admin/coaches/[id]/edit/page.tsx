import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import CoachForm from "../../_components/coach-form";
import { getActiveClubOptions, getCoachAgeCategories, getCoachById } from "@/lib/dal/coaches";

export default function EditCoachPage({ params }: PageProps<"/admin/coaches/[id]/edit">) { return <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}><EditCoach params={params} /></Suspense>; }
async function EditCoach({ params }: { params: Promise<{ id: string }> }) {
  await connection(); const { id } = await params; const [coach, clubs, ageCategories] = await Promise.all([getCoachById(id), getActiveClubOptions(), getCoachAgeCategories()]); if (!coach) notFound();
  const activeAssignments = coach.assignments.filter((item) => !item.endedAt);
  const current = activeAssignments[0];
  return <div className="space-y-6"><div><Link className="text-sm font-semibold text-emerald-800 hover:underline" href={`/admin/coaches/${id}`}>← Detail Coach</Link><h2 className="mt-5 text-2xl font-semibold text-slate-900">Edit Coach</h2><p className="mt-2 text-sm text-slate-500">Perbarui profil dan penugasan Coach.</p></div>{activeAssignments.length > 1 ? <p className="max-w-3xl rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">Coach memiliki lebih dari satu penugasan aktif. Penyimpanan ditahan agar assignment atau riwayat tidak diubah otomatis. Tinjau data penugasan terlebih dahulu.</p> : <CoachForm ageCategories={ageCategories} clubs={clubs} coach={{ id: coach.id, fullName: coach.user.fullName, email: coach.user.email, phone: coach.phone, clubId: current?.club.id ?? "", assignmentRole: current?.role ?? "ASSISTANT_COACH", ageCategoryIds: current?.ageCategories.map(({ ageCategory }) => ageCategory.id) ?? [] }} />}</div>;
}
