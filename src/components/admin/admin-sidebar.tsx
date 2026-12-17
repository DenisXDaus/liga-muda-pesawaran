"use client";

import Link from "next/link";

export type AdminActiveSection =
  | "overview"
  | "clubs"
  | "coaches"
  | "referees"
  | "players"
  | "ageCategories"
  | "seasons"
  | "competitions"
  | "registrations"
  | "matches"
  | "live"
  | "standings"
  | "stats"
  | "other";

type IconName =
  | "overview"
  | "clubs"
  | "coaches"
  | "referees"
  | "players"
  | "categories"
  | "seasons"
  | "competitions"
  | "registrations"
  | "matches"
  | "live"
  | "standings"
  | "stats";

type NavItem = {
  label: string;
  href: string;
  icon: IconName;
  section: AdminActiveSection;
};

const navGroups: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "DASHBOARD",
    items: [
      { label: "Overview", href: "/admin", icon: "overview", section: "overview" },
    ],
  },
  {
    title: "MANAJEMEN DATA",
    items: [
      { label: "Klub", href: "/admin/clubs", icon: "clubs", section: "clubs" },
      { label: "Coach", href: "/admin/coaches", icon: "coaches", section: "coaches" },
      { label: "Wasit", href: "/admin/referees", icon: "referees", section: "referees" },
      { label: "Pemain", href: "/admin/players", icon: "players", section: "players" },
      { label: "Kategori Usia", href: "/admin/age-categories", icon: "categories", section: "ageCategories" },
    ],
  },
  {
    title: "KOMPETISI",
    items: [
      { label: "Musim", href: "/admin/seasons", icon: "seasons", section: "seasons" },
      { label: "Kompetisi", href: "/admin/competitions", icon: "competitions", section: "competitions" },
      { label: "Pendaftaran", href: "/admin/registrations", icon: "registrations", section: "registrations" },
    ],
  },
  {
    title: "PERTANDINGAN",
    items: [
      { label: "Jadwal Pertandingan", href: "/admin/matches", icon: "matches", section: "matches" },
      { label: "Live Match", href: "/admin/live", icon: "live", section: "live" },
      { label: "Klasemen", href: "/admin/standings", icon: "standings", section: "standings" },
      { label: "Statistik Pemain", href: "/admin/stats", icon: "stats", section: "stats" },
    ],
  },
];

export default function AdminSidebar({
  activeSection,
  collapsed = false,
  mobileOpen = false,
  onToggleCollapse,
  onCloseMobile,
}: {
  activeSection: AdminActiveSection;
  collapsed?: boolean;
  mobileOpen?: boolean;
  onToggleCollapse?: () => void;
  onCloseMobile?: () => void;
}) {
  return (
    <>
      {mobileOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-white/10 bg-[#0d2d22] text-white transition-all duration-200 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } ${collapsed ? "w-68 lg:w-20" : "w-68"}`}
      >
        <div className={`flex h-[76px] shrink-0 items-center border-b border-white/10 px-4 ${collapsed ? "lg:justify-center" : "justify-between"}`}>
          <Link
            className="flex min-w-0 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300"
            href="/admin"
            onClick={onCloseMobile}
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-lime-300 text-lg font-black text-[#0d2d22]">
              L
            </span>
            <span className={`min-w-0 ${collapsed ? "lg:hidden" : ""}`}>
              <span className="block truncate text-xs font-extrabold tracking-[0.16em]">LIGA MUDA</span>
              <span className="mt-0.5 block truncate text-[10px] font-medium tracking-[0.2em] text-emerald-100/70">
                PESAWARAN
              </span>
            </span>
          </Link>

          <button
            aria-label="Tutup menu navigasi"
            className="inline-flex size-9 items-center justify-center rounded-lg border border-white/10 text-emerald-100 hover:bg-white/10 lg:hidden"
            onClick={onCloseMobile}
            type="button"
          >
            <svg aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>

          {onToggleCollapse && !collapsed && (
            <button
              aria-label="Ciutkan sidebar"
              className="hidden size-8 items-center justify-center rounded-lg border border-white/10 text-emerald-100/80 transition hover:bg-white/10 hover:text-white lg:inline-flex"
              onClick={onToggleCollapse}
              title="Ciutkan sidebar"
              type="button"
            >
              <svg aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
          )}
        </div>

        {onToggleCollapse && collapsed && (
          <div className="hidden justify-center border-b border-white/10 py-2 lg:flex">
            <button
              aria-label="Perluas sidebar"
              className="inline-flex size-8 items-center justify-center rounded-lg border border-white/10 text-emerald-100/80 transition hover:bg-white/10 hover:text-white"
              onClick={onToggleCollapse}
              title="Perluas sidebar"
              type="button"
            >
              <svg aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>
        )}

        <nav aria-label="Navigasi admin" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {navGroups.map((group) => (
            <div key={group.title}>
              <p className={`px-3 pb-1.5 text-[10px] font-bold tracking-[0.18em] text-emerald-100/45 ${collapsed ? "lg:hidden" : ""}`}>
                {group.title}
              </p>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const isActive = activeSection === item.section;
                  return (
                    <li key={item.href}>
                      <Link
                        aria-current={isActive ? "page" : undefined}
                        className={`flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm transition ${
                          collapsed ? "lg:justify-center lg:px-0" : ""
                        } ${
                          isActive
                            ? "bg-lime-300 font-semibold text-[#0d2d22] shadow-sm shadow-black/10"
                            : "text-emerald-50/80 hover:bg-white/8 hover:text-white"
                        }`}
                        href={item.href}
                        onClick={onCloseMobile}
                        title={collapsed ? item.label : undefined}
                      >
                        <NavIcon name={item.icon} />
                        <span className={`truncate ${collapsed ? "lg:hidden" : ""}`}>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className={`shrink-0 border-t border-white/10 p-3 ${collapsed ? "lg:hidden" : ""}`}>
          <Link
            className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs font-medium text-emerald-100/80 transition hover:bg-white/10 hover:text-white"
            href="/"
          >
            <span>Lihat beranda publik</span>
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </aside>
    </>
  );
}

function NavIcon({ name }: { name: IconName }) {
  const paths: Record<IconName, string> = {
    overview: "M3 3h7v7H3z M14 3h7v4h-7z M14 10h7v11h-7z M3 13h7v8H3z",
    clubs: "M3 21h18 M5 21V7l7-4 7 4v14 M9 9h.01 M15 9h.01 M9 13h.01 M15 13h.01 M10 21v-4h4v4",
    coaches: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M19 8v6 M22 11h-6",
    referees: "M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3z M9 12l2 2 4-4",
    players: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M23 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
    categories: "M12 3 3 8l9 5 9-5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5",
    seasons: "M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
    competitions: "M8 21h8 M12 17v4 M7 4h10v5a5 5 0 0 1-10 0V4z M7 6H4v2a4 4 0 0 0 4 4 M17 6h3v2a4 4 0 0 1-4 4",
    registrations: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2 M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v0a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z M9 14l2 2 4-4",
    matches: "M8 3v4 M16 3v4 M4 9h16 M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M9 14h2v2H9z M14 14h2v2h-2z",
    live: "M12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M16.24 7.76a6 6 0 0 1 0 8.49 M7.76 16.24a6 6 0 0 1 0-8.49 M19.07 4.93a10 10 0 0 1 0 14.14 M4.93 19.07a10 10 0 0 1 0-14.14",
    standings: "M3 3v18h18 M7 16v-4 M12 16V8 M17 16v-6",
    stats: "M12 20V10 M18 20V4 M6 20v-4",
  };

  return (
    <svg
      aria-hidden="true"
      className="size-[18px] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
    >
      <path d={paths[name]} />
    </svg>
  );
}
