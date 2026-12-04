import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import PlayerDocuments from "@/components/admin/player-documents";
import PlayerPortalShell from "@/components/player/player-portal-shell";
import { getPlayerPortalProfile } from "@/app/player/_components/player-portal-data";

export default function PlayerDocumentsPage() {
  return <Suspense fallback={<div className="min-h-80 animate-pulse rounded-3xl bg-slate-200" />}><DocumentsContent /></Suspense>;
}

async function DocumentsContent() {
  await connection();
  const player = await getPlayerPortalProfile();
  const currentByType = new Map<(typeof player.documents)[number]["type"], (typeof player.documents)[number]>();
  for (const document of player.documents) if (!currentByType.has(document.type)) currentByType.set(document.type, document);
  const approved = [...currentByType.values()].filter(({ status }) => status === "APPROVED").length;
  const needsAttention = [...currentByType.values()].filter(({ status }) => status === "REJECTED").length;
  return <PlayerPortalShell name={player.fullName} email={player.accountEmail} clubName={player.club.name}>
    <div className="space-y-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div><p className="text-xs font-semibold tracking-[0.12em] text-emerald-800">BERKAS PEMAIN</p><h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">Dokumen Saya</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Unggah berkas yang diminta dan lihat hasil pemeriksaan. Jika perlu perbaikan, ikuti catatan pada dokumen tersebut.</p></div>
        <Link className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800 focus-visible:ring-offset-2" href="/player/profile">Lihat profil</Link>
      </header>
      <section aria-label="Ringkasan dokumen" className="grid gap-3 sm:grid-cols-3">
        <MiniStat label="Jenis tersedia" value={`${currentByType.size} / 5`} />
        <MiniStat label="Disetujui" value={String(approved)} />
        <MiniStat label="Perlu diperbaiki" value={String(needsAttention)} />
      </section>
      <PlayerDocuments mode="player" presentation="portal" documents={player.documents} playerId={player.id} />
      <p className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-950">Dokumen disimpan secara privat. Setelah dokumen diganti, status pemeriksaannya akan kembali menunggu pemeriksaan Admin.</p>
    </div>
  </PlayerPortalShell>;
}

function MiniStat({ label, value }: { label: string; value: string }) { return <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-1 text-xl font-semibold text-slate-950">{value}</p></div>; }
