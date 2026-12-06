import { Suspense } from "react";
import { connection } from "next/server";
import { getAdminDashboardData } from "@/lib/dal/admin-dashboard";

const summaryItems = [
  { label: "Klub", description: "Jumlah klub dan statusnya", icon: "clubs" },
  { label: "Pemain", description: "Total profil pemain", icon: "players" },
  { label: "Pelatih", description: "Total profil pelatih", icon: "coaches" },
  { label: "Kompetisi", description: "Total kompetisi", icon: "competitions" },
  { label: "Pertandingan", description: "Total pertandingan", icon: "matches" },
] as const;

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<OverviewLoading />}>
      <AdminOverview />
    </Suspense>
  );
}

async function AdminOverview() {
  await connection();
  const dashboard = await getAdminDashboardData();
  const name = dashboard.adminName?.trim().split(/\s+/)[0] || "Admin";
  const stats = [
    {
      value: dashboard.stats.clubs.total,
      detail: `${formatCount(dashboard.stats.clubs.active)} aktif · ${formatCount(dashboard.stats.clubs.inactive)} nonaktif`,
    },
    { value: dashboard.stats.players, detail: "Profil pemain terdaftar" },
    { value: dashboard.stats.coaches, detail: "Profil pelatih terdaftar" },
    { value: dashboard.stats.competitions, detail: "Kompetisi tercatat" },
    { value: dashboard.stats.matches, detail: "Pertandingan tercatat" },
  ];

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[1.75rem] bg-[#123d2e] px-6 py-7 text-white shadow-lg shadow-emerald-950/10 sm:px-8 sm:py-9">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -right-10 -top-28 h-72 w-72 rounded-full border border-white/10" />
          <div className="absolute -right-1 -top-22 h-56 w-56 rounded-full border border-white/10" />
          <div className="absolute -bottom-24 right-1/4 h-48 w-48 rounded-full bg-lime-300/10 blur-3xl" />
        </div>
        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-lime-100">
            <span className="h-1.5 w-1.5 rounded-full bg-lime-300" />
            PANEL ADMINISTRATOR
          </span>
          <h2 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">
            Selamat datang, {name}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-emerald-50/75 sm:text-base">
            Kelola informasi, kompetisi, dan aktivitas Liga Muda Pesawaran dari satu ruang kerja.
          </p>
        </div>
        <div aria-hidden="true" className="absolute bottom-7 right-8 hidden h-16 w-16 rotate-12 rounded-2xl border border-lime-200/20 bg-lime-200/5 sm:block" />
      </section>

      <section aria-labelledby="summary-heading">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">GAMBARAN UMUM</p>
            <h2 id="summary-heading" className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
              Ringkasan dashboard
            </h2>
          </div>
          <p className="text-xs text-slate-500">Geser horizontal untuk melihat semua ringkasan</p>
        </div>

        <div
          aria-label="Ringkasan dashboard, geser horizontal untuk melihat semua kartu"
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
          role="region"
          tabIndex={0}
        >
          {summaryItems.map((item, index) => (
            <article key={item.label} className="min-w-[220px] flex-1 snap-start rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-900/2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-700">{item.label}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{item.description}</p>
                </div>
                <SummaryIcon name={item.icon} />
              </div>
              <div className="mt-6 border-t border-dashed border-slate-200 pt-4">
                <p className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {formatCount(stats[index].value)}
                </p>
                <p className="mt-1 text-xs text-slate-500">{stats[index].detail}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="activity-heading" className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-900/2 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">PEMANTAUAN</p>
            <h2 id="activity-heading" className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
              Aktivitas terbaru
            </h2>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-500">
            {dashboard.activities.length > 0
              ? `${dashboard.activities.length} aktivitas terakhir`
              : "Belum tersedia"}
          </span>
        </div>

        {dashboard.activities.length === 0 ? (
          <div className="flex min-h-44 flex-col items-center justify-center px-4 py-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-800">
              <ActivityIcon />
            </div>
            <p className="mt-4 text-sm font-semibold text-slate-700">Belum ada aktivitas untuk ditampilkan</p>
            <p className="mt-1 max-w-md text-xs leading-5 text-slate-500">
              Aktivitas pengelolaan akan muncul di sini setelah tersedia.
            </p>
          </div>
        ) : (
          <ol className="divide-y divide-slate-100">
            {dashboard.activities.map((activity, index) => (
              <li key={`${activity.entityId}-${activity.createdAt.toISOString()}-${index}`} className="flex gap-3 py-4 first:pt-5 last:pb-1 sm:gap-4">
                <span aria-hidden="true" className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
                  <ActivityIcon />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-800">
                    {actionLabel(activity.action)} {entityLabel(activity.entityType)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    ID {activity.entityId.slice(0, 8)}…
                    <span aria-hidden="true"> · </span>
                    {activity.actorName ?? "Pelaku tidak tersedia"}
                  </p>
                </div>
                <time className="shrink-0 pt-0.5 text-right text-[11px] leading-5 text-slate-400" dateTime={activity.createdAt.toISOString()}>
                  {formatActivityDate(activity.createdAt)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function OverviewLoading() {
  return (
    <div className="space-y-5" role="status" aria-label="Memuat overview admin">
      <div className="h-48 animate-pulse rounded-[1.75rem] bg-emerald-950/10" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryItems.map((item) => (
          <div key={item.label} className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        ))}
      </div>
      <div className="h-60 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}

function SummaryIcon({ name }: { name: (typeof summaryItems)[number]["icon"] }) {
  const paths = {
    clubs: "M3 21h18 M5 21V7l7-4 7 4v14 M9 9h.01 M15 9h.01 M9 13h.01 M15 13h.01 M10 21v-4h4v4",
    players: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 8v6 M23 11h-6",
    coaches: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
    competitions: "M8 21h8 M12 17v4 M7 4h10v5a5 5 0 0 1-10 0V4z M7 6H4v2a4 4 0 0 0 4 4 M17 6h3v2a4 4 0 0 1-4 4",
    matches: "M8 3v4 M16 3v4 M4 9h16 M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M9 14h2v2H9z M14 14h2v2h-2z",
  };

  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
      <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" viewBox="0 0 24 24">
        <path d={paths[name]} />
      </svg>
    </span>
  );
}

function ActivityIcon() {
  return (
    <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" viewBox="0 0 24 24">
      <path d="M12 8v4l2.5 2.5 M21 12a9 9 0 1 1-2.64-6.36 M21 4v5h-5" />
    </svg>
  );
}

function actionLabel(action: string) {
  const labels: Record<string, string> = {
    CREATE: "Membuat",
    UPDATE: "Memperbarui",
    DELETE: "Menghapus",
    APPROVE: "Menyetujui",
    REJECT: "Menolak",
  };
  return labels[action.toUpperCase()] ?? "Memperbarui";
}

function entityLabel(entityType: string) {
  const labels: Record<string, string> = {
    club: "klub",
    clubs: "klub",
    player: "pemain",
    player_profile: "profil pemain",
    coach: "pelatih",
    coach_assignment: "penugasan pelatih",
    competition: "kompetisi",
    competition_club: "keikutsertaan klub",
    match: "pertandingan",
    news: "berita",
  };
  return labels[entityType.toLowerCase()] ?? "data liga";
}

function formatCount(value: number) {
  return new Intl.NumberFormat("id-ID").format(value);
}

function formatActivityDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(value);
}
