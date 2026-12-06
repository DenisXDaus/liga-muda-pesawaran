import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import PlayerAccountForm from "@/components/admin/player-account-form";
import PlayerDocuments from "@/components/admin/player-documents";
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
  const photoUrl = safePhotoUrl(player.photoUrl);

  return <div className="space-y-6">
    {query.created === "1" && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900" role="status">Data pemain, foto, dan dokumen yang dipilih berhasil disimpan.</p>}
    {query.updated === "1" && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900" role="status">Perubahan biodata berhasil disimpan.</p>}
    {query.photoCleanup === "pending" && <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status">Foto baru sudah tersimpan. Pembersihan foto sebelumnya belum terkonfirmasi; hubungi Admin.</p>}
    <div>
      <Link className="text-sm font-semibold text-emerald-800" href="/coach/players">← Pemain</Link>
      <div className="mt-5 flex flex-wrap justify-between gap-3">
        <div><p className="text-xs font-bold tracking-[0.16em] text-emerald-800">{player.club.name}</p><h1 className="mt-1 text-2xl font-semibold text-slate-900">{player.fullName}</h1></div>
        <div className="flex flex-wrap gap-2">
          <Link className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700" href={`/coach/players/${id}/edit`}>Edit biodata</Link>
          {player.isActive && <ConfirmActionButton action={deletePlayerAction.bind(null, id)} className="rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700" confirmation="Hapus pemain? Jika ada dokumen atau riwayat kompetisi, profil akan diarsipkan agar riwayat tetap tersimpan." successMessage="Pemain dihapus jika aman atau diarsipkan karena memiliki riwayat.">Hapus / arsipkan</ConfirmActionButton>}
        </div>
      </div>
    </div>
    <section className="grid gap-4 sm:grid-cols-2">
      <Info label="Tanggal lahir" value={player.birthDate.toISOString().slice(0, 10)} />
      <Info label="Posisi / nomor" value={`${player.position || "—"}${player.jerseyNumber ? ` · #${player.jerseyNumber}` : ""}`} />
      <Info label="NIS" value={player.nis || "—"} /><Info label="NISN" value={player.nisn || "—"} />
      <Info label="Sekolah" value={player.school || "—"} /><Info label="Nama wali" value={player.guardianName || "—"} />
      <Info label="Telepon wali" value={player.guardianPhone || "—"} /><Info label="Alamat" value={player.address || "—"} />
    </section>
    {photoUrl && <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-semibold text-slate-900">Foto pemain</h2>
      {/* eslint-disable-next-line @next/next/no-img-element -- Player photo URLs are user-managed external URLs and aren't configured for Next Image optimization. */}
      <img alt={`Foto ${player.fullName}`} className="mt-4 max-h-72 max-w-xs rounded-xl object-cover" referrerPolicy="no-referrer" src={photoUrl} />
    </section>}
    <PlayerDocuments mode="coach" documents={player.documents} playerId={player.id} />
    {!player.user && player.isActive && <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="mb-3 font-semibold text-slate-900">Buat akun Player</h2><PlayerAccountForm playerId={id} /></section>}
  </div>;
}

function Info({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 break-words text-sm font-semibold text-slate-900">{value}</p></div>;
}

function safePhotoUrl(value: string | null) {
  try { const url = new URL(value ?? ""); return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null; }
  catch { return null; }
}
