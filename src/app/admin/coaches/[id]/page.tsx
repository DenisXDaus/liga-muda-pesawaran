import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import ConfirmActionButton from "@/components/admin/confirm-action-button";
import CoachPasswordForm from "../_components/coach-password-form";
import { activateCoachAction, deleteCoachAction, resetCoachPasswordAction } from "../actions";
import { getCoachById } from "@/lib/dal/coaches";

export default function CoachDetailPage({ params }: PageProps<"/admin/coaches/[id]">) {
  return <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}><CoachDetail params={params} /></Suspense>;
}

async function CoachDetail({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const coach = await getCoachById(id);
  if (!coach) notFound();
  const activeAssignment = coach.assignments.find((assignment) => !assignment.endedAt);
  const activeAssignments = coach.assignments.filter((assignment) => !assignment.endedAt);
  const activate = activateCoachAction.bind(null, coach.id);
  const remove = deleteCoachAction.bind(null, coach.id);

  return <div className="space-y-6">
    <div><Link className="text-sm font-semibold text-emerald-800 hover:underline" href="/admin/coaches">← Manajemen Coach</Link><p className="mt-5 text-[10px] font-bold tracking-[0.18em] text-emerald-800">PROFIL COACH</p><div className="mt-1 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold text-slate-900">{coach.user.fullName}</h1><div className="flex flex-wrap gap-2">{coach.user.isActive && <Link className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700" href={`/admin/coaches/${id}/edit`}>Edit Coach</Link>}{coach.user.isActive ? <ConfirmActionButton action={remove} className="rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700" confirmation="Hapus Coach? Jika masih ada relasi atau riwayat, akun akan dinonaktifkan dan riwayat tetap disimpan." successMessage="Coach dihapus jika aman atau diarsipkan karena memiliki riwayat.">Hapus / arsipkan</ConfirmActionButton> : <><ConfirmActionButton action={activate} className="rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-800" confirmation="Aktifkan kembali akun Coach? Penugasan lama tidak otomatis dipulihkan.">Aktifkan akun</ConfirmActionButton><ConfirmActionButton action={remove} className="rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700" confirmation="Hapus permanen jika aman, atau arsipkan bila memiliki riwayat?" successMessage="Coach dihapus jika aman atau diarsipkan karena memiliki riwayat.">Hapus / arsipkan</ConfirmActionButton></>}</div></div></div>
    <section className="grid gap-4 md:grid-cols-2"><Info label="Email" value={coach.user.email} /><Info label="Telepon" value={coach.phone || "Belum diisi"} /><Info label="Status akun" value={coach.user.isActive ? "Aktif" : "Nonaktif"} /><Info label="Penugasan saat ini" value={activeAssignment ? `${activeAssignment.club.name} · ${activeAssignment.role === "HEAD_COACH" ? "Head Coach" : "Assistant Coach"}` : "Tidak ada penugasan aktif"} /></section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-semibold text-slate-900">Riwayat penugasan</h2>{coach.assignments.length ? <ul className="mt-4 divide-y divide-slate-100">{coach.assignments.map((assignment) => <li className="flex flex-wrap justify-between gap-2 py-3 text-sm" key={assignment.id}><span className="font-medium text-slate-800">{assignment.club.name} · {assignment.role === "HEAD_COACH" ? "Head Coach" : "Assistant Coach"}</span><span className="text-xs text-slate-500">{assignment.startedAt.toLocaleDateString("id-ID")} – {assignment.endedAt?.toLocaleDateString("id-ID") ?? "Aktif"}</span></li>)}</ul> : <p className="mt-4 text-sm text-slate-500">Belum ada riwayat penugasan.</p>}</section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-semibold text-slate-900">Pemain pada klub penugasan aktif</h2>{activeAssignments.length ? activeAssignments.map((assignment) => <div className="mt-4" key={assignment.id}><h3 className="text-sm font-semibold text-slate-700">{assignment.club.name}</h3>{assignment.club.players.length ? <ul className="mt-2 divide-y divide-slate-100">{assignment.club.players.map((player) => <li className="flex items-center justify-between gap-3 py-2 text-sm" key={player.id}><span className="text-slate-700">{player.fullName}</span><Link className="font-semibold text-emerald-800 hover:underline" href={`/admin/players/${player.id}`}>Detail</Link></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">Belum ada pemain aktif pada klub ini.</p>}</div>) : <p className="mt-3 text-sm text-slate-500">Tidak ada penugasan klub yang aktif.</p>}</section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="mb-4 font-semibold text-slate-900">Reset password Coach</h2><CoachPasswordForm action={resetCoachPasswordAction.bind(null, coach.id)} /></section>
  </div>;
}

function Info({ label, value }: { label: string; value: string }) { return <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-2 break-words text-sm font-semibold text-slate-900">{value}</p></div>; }
