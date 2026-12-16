"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const navigation = [
  { href: "/coach", label: "Dashboard", shortLabel: "Beranda", icon: "home" },
  { href: "/coach/competitions", label: "Pendaftaran Kompetisi", shortLabel: "Kompetisi", icon: "competitions" },
  { href: "/coach/matches", label: "Jadwal & Lineup", shortLabel: "Jadwal", icon: "matches" },
  { href: "/coach/players", label: "Pemain", shortLabel: "Pemain", icon: "players" },
  { href: "/coach/profile", label: "Profil saya", shortLabel: "Profil", icon: "profile" },
] as const;

export default function CoachChrome({
  name,
  email,
  children,
}: {
  name?: string | null;
  email?: string | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const coachName = name?.trim() || "Coach";
  const initials = coachName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const pageTitle = getPageTitle(pathname);

  return (
    <div className="min-h-screen bg-[#f3f6f4] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white px-5 py-6 lg:flex">
        <Brand />

        <div className="mt-8 rounded-2xl bg-[#123d2e] p-4 text-white">
          <div className="flex items-center gap-3">
            <Avatar initials={initials} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{coachName}</p>
              <p className="mt-0.5 text-xs text-emerald-100/75">Coach</p>
            </div>
          </div>
          {email && <p className="mt-4 truncate border-t border-white/15 pt-3 text-xs text-emerald-100/85">{email}</p>}
        </div>

        <nav aria-label="Navigasi Coach" className="mt-8 space-y-1">
          {navigation.map((item) => {
            const active = isActivePath(pathname, item.href);
            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={active
                  ? "flex min-h-12 items-center gap-3 rounded-xl bg-emerald-50 px-3.5 text-sm font-semibold text-emerald-950 ring-1 ring-inset ring-emerald-900/5"
                  : "flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800"}
                href={item.href}
                key={item.href}
              >
                <NavIcon name={item.icon} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-semibold text-slate-800">Ruang Coach</p>
          <p className="mt-1 text-xs leading-5 text-slate-500">Kelola pemain pada klub dan kategori penugasan Anda.</p>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200/90 bg-white/95 px-4 py-3 backdrop-blur sm:px-7 lg:px-10 lg:py-4">
          <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3">
            <div className="min-w-0 lg:flex lg:items-center lg:gap-5">
              <div className="lg:hidden"><Brand compact /></div>
              <div className="hidden lg:block">
                <p className="text-xs font-semibold tracking-[0.12em] text-emerald-800">PORTAL COACH</p>
                <h1 className="mt-1 truncate text-xl font-semibold tracking-tight text-slate-950">{pageTitle}</h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <div className="hidden min-w-0 text-right sm:block">
                <p className="max-w-52 truncate text-sm font-semibold text-slate-800">{coachName}</p>
                <p className="max-w-52 truncate text-xs text-slate-500">{email || "Akun Coach"}</p>
              </div>
              <button
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800 focus-visible:ring-offset-2"
                onClick={() => void signOut({ redirectTo: "/login" })}
                type="button"
              >
                Keluar
              </button>
            </div>
          </div>

          <div className="mx-auto mt-3 flex max-w-[1500px] items-center gap-2 border-t border-slate-100 pt-3 sm:hidden">
            <Avatar initials={initials} small />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-800">{coachName}</p>
              <p className="truncate text-[11px] text-slate-500">{email || "Akun Coach"}</p>
            </div>
            <span className="ml-auto rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-900">Ruang Coach</span>
          </div>
          <h1 className="mx-auto mt-3 max-w-[1500px] truncate text-base font-semibold text-slate-950 lg:hidden">{pageTitle}</h1>
        </header>

        <main className="mx-auto min-h-[calc(100vh-5rem)] w-full max-w-[1500px] px-4 py-5 pb-28 sm:px-7 sm:py-7 lg:px-10 lg:pb-10">
          {children}
        </main>
      </div>

      <nav aria-label="Navigasi Coach" className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-2 pt-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] shadow-[0_-8px_24px_rgba(15,23,42,0.06)] backdrop-blur lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          {navigation.map((item) => {
            const active = isActivePath(pathname, item.href);
            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={active
                  ? "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl bg-emerald-50 px-1 text-emerald-950"
                  : "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 text-slate-500 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800"}
                href={item.href}
                key={item.href}
              >
                <NavIcon name={item.icon} />
                <span className="max-w-full truncate text-[10px] font-semibold leading-tight">{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link aria-label="Liga Muda Pesawaran — Dashboard Coach" className="inline-flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800" href="/coach">
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-lime-300 text-lg font-black text-emerald-950">L</span>
      <span className="min-w-0">
        <span className="block truncate text-xs font-extrabold tracking-[0.13em] text-emerald-950">LIGA MUDA</span>
        {!compact && <span className="mt-0.5 block text-[10px] font-medium tracking-[0.2em] text-slate-500">PESAWARAN</span>}
      </span>
    </Link>
  );
}

function Avatar({ initials, small = false }: { initials: string; small?: boolean }) {
  return <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-lime-300 font-bold text-emerald-950 ${small ? "size-8 text-[11px]" : "size-10 text-sm"}`}>{initials || "C"}</span>;
}

function NavIcon({ name }: { name: (typeof navigation)[number]["icon"] }) {
  const paths = {
    home: "m3 9 9-7 9 7v11a1 1 0 0 1-1 1h-6v-7H10v7H4a1 1 0 0 1-1-1z",
    competitions: "M8 21h8 M12 17v4 M7 4h10v5a5 5 0 0 1-10 0V4z M7 6H4v2a4 4 0 0 0 4 4 M17 6h3v2a4 4 0 0 1-4 4",
    matches: "M8 3v4 M16 3v4 M4 9h16 M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
    players: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m7-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm7-3h6m-3-3v6",
    profile: "M20 21a8 8 0 0 0-16 0m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
  };
  return <svg aria-hidden="true" className="size-[18px] shrink-0" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.65" viewBox="0 0 24 24"><path d={paths[name]} /></svg>;
}

function isActivePath(pathname: string, href: string) {
  if (href === "/coach") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getPageTitle(pathname: string) {
  if (pathname === "/coach") return "Dashboard";
  if (pathname === "/coach/competitions") return "Pendaftaran Kompetisi";
  if (pathname.startsWith("/coach/competitions/")) return "Detail kompetisi";
  if (pathname === "/coach/matches") return "Jadwal & Lineup";
  if (pathname.startsWith("/coach/matches/")) return "Detail pertandingan";
  if (pathname === "/coach/players") return "Pemain";
  if (pathname === "/coach/players/new") return "Tambah pemain";
  if (pathname.endsWith("/edit")) return "Edit pemain";
  if (pathname.startsWith("/coach/players/")) return "Detail pemain";
  if (pathname === "/coach/profile") return "Profil saya";
  return "Ruang Coach";
}
