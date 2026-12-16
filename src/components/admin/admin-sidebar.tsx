"use client";

import Link from "next/link";

type ActiveSection = "overview" | "clubs" | "coaches" | "referees" | "players" | "ageCategories" | "seasons" | "competitions" | "matches" | "other";

type IconName =
  | "overview"
  | "clubs"
  | "players"
  | "coaches"
  | "categories"
  | "competitions"
  | "matches"
  | "news"
  | "gallery"
  | "settings";

const navigation: { label: string; icon: IconName; href?: string }[] = [
  { label: "Overview", icon: "overview", href: "/admin" },
  { label: "Manajemen Klub", icon: "clubs", href: "/admin/clubs" },
  { label: "Manajemen Coach", icon: "coaches", href: "/admin/coaches" },
  { label: "Manajemen Wasit", icon: "coaches", href: "/admin/referees" },
  { label: "Manajemen Pemain", icon: "players", href: "/admin/players" },
  { label: "Kategori Usia", icon: "categories", href: "/admin/age-categories" },
  { label: "Manajemen Musim", icon: "competitions", href: "/admin/seasons" },
  { label: "Kompetisi", icon: "competitions", href: "/admin/competitions" },
  { label: "Jadwal & Pertandingan", icon: "matches", href: "/admin/matches" },
  { label: "Berita", icon: "news" },
  { label: "Galeri", icon: "gallery" },
  { label: "Pengaturan", icon: "settings" },
];

export default function AdminSidebar({
  activeSection,
}: {
  activeSection: ActiveSection;
}) {
  return (
    <aside className="border-b border-emerald-950/10 bg-[#123d2e] text-white lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:w-72 lg:flex-col lg:border-b-0 lg:border-r lg:border-white/10">
      <div className="flex items-center gap-3 px-5 py-5 sm:px-7 lg:px-7 lg:py-7">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-lime-300 text-[#123d2e] shadow-sm shadow-black/10">
          <span aria-hidden="true" className="text-xl font-black">L</span>
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-extrabold tracking-[0.15em]">LIGA MUDA</p>
          <p className="mt-0.5 text-[11px] font-medium tracking-[0.2em] text-emerald-100/70">
            PESAWARAN
          </p>
        </div>
      </div>

      <div className="hidden px-7 pb-3 pt-5 text-[10px] font-bold tracking-[0.2em] text-emerald-100/45 lg:block">
        MENU UTAMA
      </div>
      <nav aria-label="Navigasi admin" className="flex gap-2 overflow-x-auto px-4 pb-4 sm:px-6 lg:block lg:space-y-1 lg:overflow-visible lg:px-4 lg:pb-6">
        {navigation.map((item) => {
          const isActive =
            (item.href === "/admin" && activeSection === "overview") ||
            (item.href === "/admin/clubs" && activeSection === "clubs") ||
            (item.href === "/admin/coaches" && activeSection === "coaches") ||
            (item.href === "/admin/referees" && activeSection === "referees") ||
            (item.href === "/admin/players" && activeSection === "players") ||
            (item.href === "/admin/age-categories" && activeSection === "ageCategories") ||
            (item.href === "/admin/seasons" && activeSection === "seasons") ||
            (item.href === "/admin/competitions" && activeSection === "competitions") ||
            (item.href === "/admin/matches" && activeSection === "matches");

          return (
            <div key={item.label} className="shrink-0 lg:block">
              {item.href ? (
                <Link
                  aria-current={isActive ? "page" : undefined}
                  className={
                    isActive
                      ? "flex min-h-10 items-center gap-3 rounded-xl border border-lime-200/10 bg-lime-300 px-3 text-sm font-semibold text-[#123d2e] shadow-sm shadow-black/10 lg:min-h-11 lg:px-3.5"
                      : "flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm text-emerald-50/75 transition hover:bg-white/5 hover:text-white lg:min-h-11 lg:px-3.5"
                  }
                  href={item.href}
                >
                  <NavIcon name={item.icon} />
                  <span className="whitespace-nowrap">{item.label}</span>
                </Link>
              ) : (
                <div
                  aria-disabled="true"
                  className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm text-emerald-50/75 lg:min-h-11 lg:px-3.5"
                  title="Menu ini segera hadir"
                >
                  <NavIcon name={item.icon} />
                  <span className="whitespace-nowrap">{item.label}</span>
                  <span className="hidden whitespace-nowrap rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[9px] font-medium text-emerald-100/55 lg:ml-auto lg:inline-flex">
                    Segera hadir
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="mt-auto hidden px-7 pb-6 lg:block">
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
          <p className="text-xs font-semibold text-white">Ruang pengelola liga</p>
          <p className="mt-1.5 text-xs leading-5 text-emerald-100/60">
            Kelola informasi Liga Muda Pesawaran dari satu tempat.
          </p>
        </div>
        <p className="mt-5 text-[10px] tracking-wide text-emerald-100/40">
          LIGA MUDA PESAWARAN
        </p>
      </div>
    </aside>
  );
}

function NavIcon({ name }: { name: IconName }) {
  const paths: Record<IconName, string> = {
    overview: "M3 3h7v7H3z M14 3h7v4h-7z M14 10h7v11h-7z M3 13h7v8H3z",
    clubs: "M3 21h18 M5 21V7l7-4 7 4v14 M9 9h.01 M15 9h.01 M9 13h.01 M15 13h.01 M10 21v-4h4v4",
    players: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 8v6 M23 11h-6",
    coaches: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M19 8v6 M22 11h-6",
    categories: "M12 3 3 8l9 5 9-5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5",
    competitions: "M8 21h8 M12 17v4 M7 4h10v5a5 5 0 0 1-10 0V4z M7 6H4v2a4 4 0 0 0 4 4 M17 6h3v2a4 4 0 0 1-4 4",
    matches: "M8 3v4 M16 3v4 M4 9h16 M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M9 14h2v2H9z M14 14h2v2h-2z",
    news: "M4 4h16v16H4z M8 8h8 M8 12h8 M8 16h5",
    gallery: "M3 5h18v14H3z M8 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3 M3 16l5-5 4 4 3-3 6 6",
    settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 2.9-.2-.1a1.7 1.7 0 0 0-1.9.1l-.1.1h-3.4l-.1-.2a1.7 1.7 0 0 0-1.5-1l-.2.1-2.9-1.7.1-.2a1.7 1.7 0 0 0-.1-1.9l-.1-.1v-3.4l.2-.1a1.7 1.7 0 0 0 1-1.5l-.1-.2 1.7-2.9.2.1a1.7 1.7 0 0 0 1.9-.1l.1-.1h3.4l.1.2a1.7 1.7 0 0 0 1.5 1l.2-.1 2.9 1.7-.1.2a1.7 1.7 0 0 0 .1 1.9l.1.1V15z",
  };

  return (
    <svg
      aria-hidden="true"
      className="h-[18px] w-[18px] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
      viewBox="0 0 24 24"
    >
      <path d={paths[name]} />
    </svg>
  );
}
