import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { CompetitionPlayerStatus, RegistrationStatus, UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { MIN_CLUB_ACTIVE_PLAYERS } from "@/lib/club-readiness";
import { prisma } from "@/lib/prisma";

export default function AdminRegistrationsPage() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white" />}>
      <RegistrationsOverview />
    </Suspense>
  );
}

async function RegistrationsOverview() {
  await connection();
  await requireRole(UserRole.ADMIN);

  const [pendingClubs, pendingPlayers, competitions] = await Promise.all([
    prisma.competition_clubs.findMany({
      where: { status: RegistrationStatus.PENDING },
      orderBy: { registeredAt: "asc" },
      select: {
        id: true,
        registeredAt: true,
        competition: { select: { id: true, name: true, ageCategory: { select: { name: true } } } },
        club: { select: { id: true, name: true, _count: { select: { players: { where: { isActive: true } } } } } },
      },
    }),
    prisma.competition_players.findMany({
      where: { status: CompetitionPlayerStatus.PENDING },
      orderBy: { registeredAt: "asc" },
      take: 30,
      select: {
        id: true,
        ageAtRegistration: true,
        registeredAt: true,
        competition: { select: { id: true, name: true, ageCategory: { select: { name: true } } } },
        competitionClub: { select: { status: true, club: { select: { name: true } } } },
        playerProfile: { select: { id: true, fullName: true } },
      },
    }),
    prisma.competitions.findMany({
      orderBy: [{ season: { year: "desc" } }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        status: true,
        season: { select: { name: true } },
        ageCategory: { select: { name: true } },
        _count: { select: { clubs: true, players: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">KOMPETISI</p>
          <h2 className="mt-1 text-2xl font-semibold text-slate-900">Verifikasi Pendaftaran</h2>
          <p className="mt-1 text-sm text-slate-500">
            Pantau antrean persetujuan klub (syarat minimal {MIN_CLUB_ACTIVE_PLAYERS} pemain aktif) dan pendaftaran pemain ke kompetisi.
          </p>
        </div>
        <Link className="rounded-xl bg-[#123d2e] px-4 py-2.5 text-center text-sm font-semibold text-white" href="/admin/competitions">
          Buka daftar kompetisi
        </Link>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <Kpi label="Klub menunggu verifikasi" value={pendingClubs.length} tone="amber" />
        <Kpi label="Pemain menunggu verifikasi" value={pendingPlayers.length} tone="sky" />
        <Kpi label="Total kompetisi" value={competitions.length} tone="emerald" />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-semibold text-slate-900">Antrean pendaftaran klub ({pendingClubs.length})</h3>
        {pendingClubs.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
            Tidak ada pendaftaran klub yang menunggu persetujuan.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {pendingClubs.map((entry) => {
              const activePlayers = entry.club._count.players;
              return (
                <div className="flex flex-wrap items-center justify-between gap-3 py-3" key={entry.id}>
                  <div>
                    <p className="font-semibold text-slate-900">{entry.club.name}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {entry.competition.name} ({entry.competition.ageCategory.name}) · {activePlayers} pemain aktif di klub
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${activePlayers >= MIN_CLUB_ACTIVE_PLAYERS ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                      {activePlayers >= MIN_CLUB_ACTIVE_PLAYERS ? "Syarat 11 pemain terpenuhi" : `Kurang ${MIN_CLUB_ACTIVE_PLAYERS - activePlayers} pemain`}
                    </span>
                    <Link className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50" href={`/admin/competitions/${entry.competition.id}`}>
                      Verifikasi →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-semibold text-slate-900">Antrean pendaftaran pemain ({pendingPlayers.length})</h3>
        {pendingPlayers.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
            Tidak ada pendaftaran pemain yang menunggu persetujuan.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {pendingPlayers.map((reg) => (
              <div className="flex flex-wrap items-center justify-between gap-3 py-3" key={reg.id}>
                <div>
                  <p className="font-semibold text-slate-900">{reg.playerProfile.fullName}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {reg.competitionClub.club.name} · {reg.competition.name} ({reg.competition.ageCategory.name}) · {reg.ageAtRegistration} tahun saat daftar
                  </p>
                </div>
                <Link className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50" href={`/admin/competitions/${reg.competition.id}`}>
                  Tinjau di kompetisi →
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Kpi({ label, value, tone }: { label: string; value: number; tone: "amber" | "sky" | "emerald" }) {
  const styles = {
    amber: "border-amber-200 bg-amber-50/70 text-amber-950",
    sky: "border-sky-200 bg-sky-50/70 text-sky-950",
    emerald: "border-emerald-200 bg-emerald-50/70 text-emerald-950",
  };
  return (
    <div className={`rounded-2xl border p-5 ${styles[tone]}`}>
      <p className="text-xs font-semibold opacity-80">{label}</p>
      <p className="mt-2 text-3xl font-bold tabular-nums">{value}</p>
    </div>
  );
}
