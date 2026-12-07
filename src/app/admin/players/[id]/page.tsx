import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import ConfirmActionButton from "@/components/admin/confirm-action-button";
import PlayerAccountForm from "@/components/admin/player-account-form";
import PlayerDocuments from "@/components/admin/player-documents";
import PlayerProfileDetails from "@/components/admin/player-profile-details";
import { deletePlayerAction, setPlayerAccountActiveAction } from "../actions";
import { connection } from "next/server";
import { getPlayerById } from "@/lib/dal/players";

export default function PlayerDetailPage({ params, searchParams }: PageProps<"/admin/players/[id]">) { return <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}><PlayerDetail params={params} searchParams={searchParams} /></Suspense>; }
async function PlayerDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; updated?: string; photoCleanup?: string }> }) {
  await connection(); const [{ id }, query] = await Promise.all([params, searchParams]); const player = await getPlayerById(id); if (!player) notFound();
  const setActive = setPlayerAccountActiveAction.bind(null, id, true);
  const setInactive = setPlayerAccountActiveAction.bind(null, id, false);
  const deletePlayer = deletePlayerAction.bind(null, id);
  return <div className="space-y-6"><div><Link className="text-sm font-semibold text-emerald-800 hover:underline" href="/admin/players">← Manajemen Pemain</Link><div className="mt-5 flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">PROFIL PEMAIN</p><h2 className="mt-1 text-2xl font-semibold text-slate-900">{player.fullName}</h2></div><div className="flex flex-wrap gap-2"><Link className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700" href={`/admin/players/${id}/edit`}>Edit biodata</Link><ConfirmActionButton action={deletePlayer} className="rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700" confirmation="Hapus pemain secara permanen beserta akun, dokumen privat, undangan, dan pendaftarannya yang belum masuk susunan pertandingan? Jika tercatat di susunan pemain/kejadian pertandingan, penghapusan ditolak dan data tetap utuh." removedHref="/admin/players" removedLabel="Kembali ke daftar pemain">Hapus pemain</ConfirmActionButton>{player.user && player.isActive && (player.user.isActive ? <ConfirmActionButton action={setInactive} className="rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700" confirmation="Nonaktifkan akun Player ini? Biodata dan riwayat tetap tersimpan.">Nonaktifkan akun</ConfirmActionButton> : <ConfirmActionButton action={setActive} className="rounded-xl border border-emerald-200 px-4 py-2.5 text-sm font-semibold text-emerald-800" confirmation="Aktifkan kembali akun Player ini?">Aktifkan akun</ConfirmActionButton>)}</div></div></div>
    {query.created === "1" && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900" role="status">Data pemain, foto, dan dokumen yang dipilih berhasil disimpan.</p>}
    {query.updated === "1" && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900" role="status">Perubahan biodata berhasil disimpan.</p>}
    {query.photoCleanup === "pending" && <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status">Foto baru sudah tersimpan. Pembersihan foto sebelumnya belum terkonfirmasi; hubungi Admin.</p>}
    <PlayerProfileDetails player={player} showAccountEmail />
    <PlayerDocuments mode="admin" documents={player.documents} playerId={player.id} />
    {!player.user && player.isActive ? <section className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="mb-4 font-semibold text-slate-900">Buat akun Player</h3><PlayerAccountForm playerId={player.id} /></section> : player.user && <section className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="mb-4 font-semibold text-slate-900">Atur ulang password akun</h3><PlayerAccountForm mode="reset" playerId={player.id} /></section>}
    <section className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="font-semibold text-slate-900">Pendaftaran kompetisi</h3>{player.registrations.length ? <ul className="mt-3 divide-y divide-slate-100">{player.registrations.map((registration, index) => <li className="py-3 text-sm" key={`${registration.competition.name}-${index}`}><p className="font-medium text-slate-800">{registration.competition.name}</p><p className="mt-1 text-xs text-slate-500">{registration.competition.season.name} · {registration.competition.ageCategory.name} · {registration.status}</p></li>)}</ul> : <p className="mt-3 text-sm text-slate-500">Belum terdaftar pada kompetisi.</p>}</section></div>;
}
