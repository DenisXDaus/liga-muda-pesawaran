import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import PlayerAccountForm from "@/components/admin/player-account-form";
import PlayerDocuments from "@/components/admin/player-documents";
import PlayerProfileDetails from "@/components/admin/player-profile-details";
import { deletePlayerAction } from "@/app/admin/players/actions";
import ConfirmActionButton from "@/components/admin/confirm-action-button";
import { getPlayerById } from "@/lib/dal/players";

export default function CoachPlayerDetailPage({ params, searchParams }: PageProps<"/coach/players/[id]">) {
  return <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white" />}><PlayerDetail params={params} searchParams={searchParams} /></Suspense>;
}

async function PlayerDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; updated?: string; photoCleanup?: string }> }) {
  await connection();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const player = await getPlayerById(id);
  if (!player) notFound();

  return <div className="space-y-6">
    {query.created === "1" && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900" role="status">Data pemain, foto, dan dokumen yang dipilih berhasil disimpan.</p>}
    {query.updated === "1" && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900" role="status">Perubahan biodata berhasil disimpan.</p>}
    {query.photoCleanup === "pending" && <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status">Foto baru sudah tersimpan. Pembersihan foto sebelumnya belum terkonfirmasi; hubungi Admin.</p>}
    <div>
      <Link className="inline-flex min-h-10 items-center text-sm font-semibold text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800" href="/coach/players">← Pemain</Link>
      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div><p className="text-xs font-bold tracking-[0.16em] text-emerald-800">{player.club.name}</p><h1 className="mt-1 text-2xl font-semibold text-slate-900">{player.fullName}</h1></div>
        <div className="grid w-full gap-2 sm:w-auto sm:grid-flow-col">
      <Link className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800" href={`/coach/players/${id}/edit`}>Edit biodata</Link>
      {player.isActive && <ConfirmActionButton action={deletePlayerAction.bind(null, id)} className="min-h-11 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700" confirmation="Hapus permanen pemain beserta data pribadi dan dokumen terkait? Jika ada riwayat kompetisi/pertandingan, penghapusan akan ditolak dan data tetap utuh." removedHref="/coach/players" removedLabel="Kembali ke daftar pemain">Hapus pemain</ConfirmActionButton>}
        </div>
      </div>
    </div>
    <PlayerProfileDetails player={player} />
    <PlayerDocuments mode="coach" documents={player.documents} playerId={player.id} />
    {!player.user && player.isActive && <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="mb-3 font-semibold text-slate-900">Buat akun Player</h2><PlayerAccountForm playerId={id} /></section>}
  </div>;
}
