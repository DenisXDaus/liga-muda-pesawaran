import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getCoaches } from "@/lib/dal/coaches";

export default function CoachesPage({ searchParams }: PageProps<"/admin/coaches">) {
  return <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white" />}><CoachList searchParams={searchParams} /></Suspense>;
}

async function CoachList({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; created?: string }> }) {
  await connection();
  const { q, status: requestedStatus, created } = await searchParams;
  const status = requestedStatus === "active" || requestedStatus === "inactive" ? requestedStatus : "all";
  const coaches = await getCoaches(q, status);
  const search = q?.trim().slice(0, 100) ?? "";
  return <div className="space-y-6">
    {created === "1" && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">Akun dan penugasan Coach berhasil dibuat.</p>}
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">DATA & ORGANISASI</p><h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Manajemen Coach</h2><p className="mt-2 text-sm text-slate-500">Kelola akun, status, dan penugasan pelatih klub.</p></div><Link className="rounded-xl bg-[#123d2e] px-4 py-3 text-center text-sm font-semibold text-white" href="/admin/coaches/new">Tambah Coach</Link></div>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <form action="/admin/coaches" className="mb-5 flex flex-col gap-2 border-b border-slate-100 pb-5 sm:flex-row"><label className="sr-only" htmlFor="coach-search">Cari nama atau email Coach</label><input className="min-h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none focus:border-emerald-700 focus:bg-white" defaultValue={search} id="coach-search" maxLength={100} name="q" placeholder="Nama atau email Coach" /><label className="sr-only" htmlFor="coach-status">Filter status akun</label><select className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm" defaultValue={status} id="coach-status" name="status"><option value="all">Semua status</option><option value="active">Aktif</option><option value="inactive">Nonaktif</option></select><button className="rounded-xl bg-[#123d2e] px-5 py-3 text-sm font-semibold text-white">Cari</button></form>
      {coaches.length === 0 ? <EmptyState searched={Boolean(search)} /> : <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="text-xs text-slate-500"><tr><th className="px-3 py-3 font-semibold">Coach</th><th className="px-3 py-3 font-semibold">Penugasan aktif & kategori</th><th className="px-3 py-3 font-semibold">Status akun</th><th className="px-3 py-3 text-right font-semibold">Aksi</th></tr></thead><tbody className="divide-y divide-slate-100">{coaches.map((coach) => <tr key={coach.id}><td className="px-3 py-4"><p className="font-semibold text-slate-900">{coach.user.fullName}</p><p className="mt-1 text-xs text-slate-500">{coach.user.email}</p></td><td className="px-3 py-4">{coach.assignments.length ? <><ul className="space-y-2">{coach.assignments.map((assignment) => <li key={assignment.id} className="text-xs text-slate-600"><p>{assignment.club.name} · {assignment.role === "HEAD_COACH" ? "Head Coach" : "Assistant Coach"}</p><p className="mt-1 text-slate-500">Kategori: {assignment.ageCategories.length ? assignment.ageCategories.map(({ ageCategory }) => `${ageCategory.name} (${ageCategory.code ?? "tanpa kode"})${ageCategory.isActive ? "" : " · nonaktif"}`).join(", ") : "Belum diatur — akses pemain belum diberikan"}</p></li>)}</ul>{coach.assignments.length > 1 && <p className="mt-2 text-xs font-medium text-amber-800">Lebih dari satu penugasan aktif; akses pemain dinonaktifkan sampai diperiksa.</p>}</> : <span className="text-xs text-slate-400">Tidak ada penugasan aktif</span>}</td><td className="px-3 py-4"><Status active={coach.user.isActive} /></td><td className="px-3 py-4 text-right"><Link className="font-semibold text-emerald-800 hover:underline" href={`/admin/coaches/${coach.id}`}>Lihat detail</Link></td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}

function Status({ active }: { active: boolean }) { return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${active ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{active ? "Aktif" : "Nonaktif"}</span>; }
function EmptyState({ searched }: { searched: boolean }) { return <div className="flex min-h-52 flex-col items-center justify-center text-center"><p className="text-sm font-semibold text-slate-800">{searched ? "Coach tidak ditemukan" : "Belum ada Coach"}</p><p className="mt-1 text-xs text-slate-500">{searched ? "Coba ubah kata pencarian." : "Akun Coach yang dibuat akan tercantum di sini."}</p></div>; }
