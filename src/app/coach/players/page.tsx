import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getPlayers } from "@/lib/dal/players";

export default function CoachPlayersPage({ searchParams }: PageProps<"/coach/players">) {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white" />}>
      <PlayerList searchParams={searchParams} />
    </Suspense>
  );
}

async function PlayerList({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await connection();
  const { q } = await searchParams;
  const players = await getPlayers(q);
  const search = q?.trim().slice(0, 100) ?? "";

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">PEMAIN KLUB TUGAS</p>
          <h2 className="mt-1 text-2xl font-semibold text-slate-900">Pemain</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Daftar ini hanya memuat pemain aktif pada klub dan kategori usia penugasan Anda.
          </p>
        </div>
        <Link className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#123d2e] px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800 focus-visible:ring-offset-2 sm:w-auto" href="/coach/players/new">
          Tambah Pemain
        </Link>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <form action="/coach/players" className="grid gap-2 border-b border-slate-100 p-4 sm:grid-cols-[1fr_auto] sm:p-5">
          <label className="sr-only" htmlFor="q">Cari pemain</label>
          <input
            className="min-h-11 min-w-0 rounded-xl border border-slate-200 px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
            defaultValue={search}
            id="q"
            maxLength={100}
            name="q"
            placeholder="Cari nama, sekolah, atau klub"
          />
          <button className="min-h-11 rounded-xl bg-[#123d2e] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800 focus-visible:ring-offset-2" type="submit">
            Cari pemain
          </button>
        </form>

        {players.length ? (
          <>
            <p className="px-4 pt-4 text-xs font-medium text-slate-500 sm:px-5">
              {players.length} pemain{search ? " ditemukan" : " ditampilkan"}
            </p>

            <ul className="grid gap-3 p-4 md:hidden">
              {players.map((player) => (
                <li className="rounded-xl border border-slate-200 bg-white p-4" key={player.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words font-semibold text-slate-900">{player.fullName}</h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {player.age === null ? "Umur belum dapat dihitung" : `${player.age} tahun`}
                        {player.position ? ` · ${player.position}` : ""}
                      </p>
                    </div>
                    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-sm font-bold text-emerald-900">
                      {player.fullName.trim().charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <dl className="mt-4 grid gap-2 border-t border-slate-100 pt-3 text-sm">
                    <div className="min-w-0">
                      <dt className="text-xs text-slate-500">Klub</dt>
                      <dd className="mt-0.5 break-words font-medium text-slate-800">{player.club.name}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs text-slate-500">Kategori penugasan</dt>
                      <dd className="mt-0.5 break-words font-medium text-slate-800">{player.ageCategories.join(", ")}</dd>
                    </div>
                  </dl>
                  <Link className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-lg border border-emerald-200 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800" href={`/coach/players/${player.id}`}>
                    Lihat detail
                  </Link>
                </li>
              ))}
            </ul>

            <div className="hidden overflow-x-auto p-4 md:block md:p-5">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="rounded-l-lg px-4 py-3 font-semibold">Pemain</th>
                    <th className="px-4 py-3 font-semibold">Klub & kategori</th>
                    <th className="px-4 py-3 font-semibold">Posisi</th>
                    <th className="rounded-r-lg px-4 py-3 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {players.map((player) => (
                    <tr key={player.id}>
                      <td className="max-w-64 px-4 py-4">
                        <p className="break-words font-semibold text-slate-900">{player.fullName}</p>
                        <p className="mt-1 text-xs text-slate-500">{player.age === null ? "Umur belum dapat dihitung" : `${player.age} tahun`}</p>
                      </td>
                      <td className="max-w-64 px-4 py-4">
                        <p className="break-words text-slate-700">{player.club.name}</p>
                        <p className="mt-1 break-words text-xs text-slate-500">{player.ageCategories.join(", ")}</p>
                      </td>
                      <td className="px-4 py-4 text-slate-600">{player.position || "Belum diisi"}</td>
                      <td className="px-4 py-4 text-right">
                        <Link className="inline-flex min-h-9 items-center rounded-lg border border-emerald-200 px-3 py-1.5 font-semibold text-emerald-800 transition hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800" href={`/coach/players/${player.id}`}>
                          Detail
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="px-5 py-12 text-center sm:px-8 sm:py-16">
            <span aria-hidden="true" className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-xl text-emerald-900">P</span>
            <h3 className="mt-4 font-semibold text-slate-800">{search ? "Pemain tidak ditemukan" : "Belum ada pemain pada kategori usia Anda"}</h3>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
              {search
                ? "Coba kata kunci lain atau hapus pencarian untuk melihat semua pemain dalam cakupan penugasan Anda."
                : "Pemain harus berada di klub aktif dan rentang umur kategori penugasan Anda. Jika penugasan aktif belum memiliki kategori usia yang valid, hubungi Admin untuk mengaturnya; akses pemain tidak diberikan otomatis."}
            </p>
            {search && (
              <Link className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800" href="/coach/players">
                Hapus pencarian
              </Link>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
