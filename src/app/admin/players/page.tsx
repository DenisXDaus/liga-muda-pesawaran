import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getPlayers } from "@/lib/dal/players";
import PlayerAvatar from "@/components/player/player-avatar";
import { formatPlayerBirthDate } from "@/lib/player-age";

export default function PlayersPage({ searchParams }: PageProps<"/admin/players">) {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white" />}>
      <PlayerList searchParams={searchParams} />
    </Suspense>
  );
}

async function PlayerList({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  await connection();
  const { q, status: requestedStatus } = await searchParams;
  const status = requestedStatus === "active" || requestedStatus === "archived" ? requestedStatus : "all";
  const players = await getPlayers(q, status);
  const search = q?.trim().slice(0, 100) ?? "";

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">DATA & ORGANISASI</p>
          <h2 className="mt-1 text-2xl font-semibold text-slate-900">Manajemen Pemain</h2>
          <p className="mt-2 text-sm text-slate-500">Kelola biodata, dokumen, arsip, dan akun pemain.</p>
        </div>
        <Link className="rounded-xl bg-[#123d2e] px-4 py-3 text-center text-sm font-semibold text-white" href="/admin/players/new">Tambah Pemain</Link>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <form action="/admin/players" className="mb-5 flex flex-col gap-2 border-b border-slate-100 pb-5 sm:flex-row">
          <label className="sr-only" htmlFor="player-search">Cari nama pemain, sekolah, atau klub</label>
          <input className="min-h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none focus:border-emerald-700 focus:bg-white" defaultValue={search} id="player-search" maxLength={100} name="q" placeholder="Nama pemain, sekolah, atau klub" />
          <label className="sr-only" htmlFor="player-status">Filter status profil</label>
          <select className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700 outline-none focus:border-emerald-700 focus:bg-white" defaultValue={status} id="player-status" name="status">
            <option value="all">Semua status</option>
            <option value="active">Aktif</option>
            <option value="archived">Diarsipkan</option>
          </select>
          <button className="rounded-xl bg-[#123d2e] px-5 py-3 text-sm font-semibold text-white">Cari</button>
        </form>

        {players.length === 0 ? (
          <div className="flex min-h-52 flex-col items-center justify-center text-center">
            <p className="text-sm font-semibold text-slate-800">{search ? "Pemain tidak ditemukan" : "Belum ada pemain"}</p>
            <p className="mt-1 text-xs text-slate-500">{search ? "Coba kata pencarian lain." : "Data pemain yang dikelola akan muncul di sini."}</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="px-4 py-3 font-semibold">Pemain</th><th className="px-4 py-3 font-semibold">Klub</th><th className="px-4 py-3 font-semibold">Posisi / Nomor</th><th className="px-4 py-3 font-semibold">Status profil</th><th className="px-4 py-3 font-semibold">Kelengkapan dokumen</th><th className="px-4 py-3 text-right">Aksi</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {players.map((player) => {
                  return (
                    <tr className="align-middle" key={player.id}>
                      <td className="px-4 py-4"><div className="flex min-w-0 items-center gap-3"><PlayerAvatar name={player.fullName} photoUrl={player.photoUrl} /><div className="min-w-0"><p className="max-w-64 truncate font-semibold text-slate-900" title={player.fullName}>{player.fullName}</p><p className="mt-1 text-xs text-slate-500">Lahir {formatPlayerBirthDate(player.birthDate)}{player.age === null ? "" : ` · ${player.age} tahun`}</p></div></div></td>
                      <td className="max-w-48 px-4 py-4"><span className="block truncate text-slate-700" title={player.club.name}>{player.club.name}</span></td>
                      <td className="px-4 py-4 text-slate-600">{player.position || "Belum diisi"}<span className="mt-1 block text-xs text-slate-500">{player.jerseyNumber === null ? "Nomor belum diisi" : `Nomor #${player.jerseyNumber}`}</span></td>
                      <td className="px-4 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${player.isActive ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{player.isActive ? "Aktif" : "Diarsipkan"}</span></td>
                      <td className="px-4 py-4"><p className="font-semibold tabular-nums text-slate-800">{player.documentSummary.available}/{player.documentSummary.total} tersedia</p><p className="mt-1 text-xs text-slate-500">{player.documentSummary.approved} disetujui · {player.documentSummary.pending} menunggu{player.documentSummary.rejected ? ` · ${player.documentSummary.rejected} ditolak` : ""}</p></td>
                      <td className="px-4 py-4 text-right"><Link className="inline-flex min-h-9 items-center rounded-lg border border-emerald-200 px-3 py-1.5 font-semibold text-emerald-800 transition hover:bg-emerald-50" href={`/admin/players/${player.id}`}>Detail</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
