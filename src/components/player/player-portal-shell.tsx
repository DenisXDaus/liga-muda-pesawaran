"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const navigation = [
  { href: "/player", label: "Dashboard", shortLabel: "Beranda", icon: "home" },
  { href: "/player/matches", label: "Pertandingan", shortLabel: "Jadwal", icon: "matches" },
  { href: "/player/profile", label: "Profil Saya", shortLabel: "Profil", icon: "profile" },
  { href: "/player/documents", label: "Dokumen Saya", shortLabel: "Dokumen", icon: "documents" },
  { href: "/player/account", label: "Akun", shortLabel: "Akun", icon: "account" },
] as const;

export default function PlayerPortalShell({
  children,
  clubName,
  email,
  name,
}: {
  children: ReactNode;
  clubName: string;
  email: string | null;
  name: string;
}) {
  const pathname = usePathname();
  const pageTitle = getPageTitle(pathname);
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "P";

  return (
    <div className="min-h-screen bg-[#f3f6f4] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-68 flex-col border-r border-slate-200 bg-white px-5 py-6 lg:flex">
        <Brand />

        <div className="mt-8 rounded-2xl bg-[#123d2e] p-4 text-white">
          <div className="flex items-center gap-3">
            <Avatar initials={initials} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="mt-0.5 truncate text-xs text-emerald-100/75">Pemain</p>
            </div>
          </div>
          <p className="mt-4 truncate border-t border-white/15 pt-3 text-xs text-emerald-100/85">{clubName}</p>
        </div>

        <nav aria-label="Navigasi Player" className="mt-8 space-y-1">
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
          <p className="text-xs font-semibold text-slate-800">Portal pemain</p>
          <p className="mt-1 text-xs leading-5 text-slate-500">Kelola profil dan pantau dokumen Anda.</p>
        </div>
      </aside>

      <div className="lg:pl-68">
        <header className="sticky top-0 z-20 border-b border-slate-200/90 bg-white/95 px-4 py-3 backdrop-blur sm:px-7 lg:px-10 lg:py-4">
          <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3">
            <div className="min-w-0 lg:flex lg:items-center lg:gap-5">
              <div className="lg:hidden"><Brand compact /></div>
              <div className="hidden lg:block">
                <p className="text-xs font-semibold tracking-[0.12em] text-emerald-800">PORTAL PLAYER</p>
                <h1 className="mt-1 truncate text-xl font-semibold tracking-tight text-slate-950">{pageTitle}</h1>
              </div>
              <p className="hidden max-w-52 truncate text-sm text-slate-500 lg:block">{clubName}</p>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <div className="hidden min-w-0 text-right sm:block">
                <p className="max-w-52 truncate text-sm font-semibold text-slate-800">{name}</p>
                <p className="max-w-52 truncate text-xs text-slate-500">{email || "Email tidak tersedia"}</p>
              </div>
              <button
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800 focus-visible:ring-offset-2"
                onClick={() => void signOut({ redirectTo: "/login" })}
                type="button"
              >
                <svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 20 20"><path d="M8 15.5 13.5 10 8 4.5M13 10H2.5m8-6.5h4.8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-4.8" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" /></svg>
                <span>Keluar</span>
              </button>
            </div>
          </div>

          <div className="mx-auto mt-3 flex max-w-[1500px] items-center gap-2 border-t border-slate-100 pt-3 sm:hidden">
            <Avatar initials={initials} small />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-800">{name}</p>
              <p className="truncate text-[11px] text-slate-500">{email || "Email tidak tersedia"}</p>
            </div>
            <span className="ml-auto max-w-[42%] truncate rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-900">{clubName}</span>
          </div>
          <h1 className="mx-auto mt-3 max-w-[1500px] truncate text-base font-semibold text-slate-950 lg:hidden">{pageTitle}</h1>
        </header>

        <main className="mx-auto min-h-[calc(100vh-5rem)] w-full max-w-[1500px] px-4 py-5 pb-28 sm:px-7 sm:py-7 lg:px-10 lg:pb-10">
          {children}
        </main>
      </div>

      <nav aria-label="Navigasi Player" className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-2 pt-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] shadow-[0_-8px_24px_rgba(15,23,42,0.06)] backdrop-blur lg:hidden">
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
    <Link aria-label="Liga Muda Pesawaran — Dashboard Player" className="inline-flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800" href="/player">
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-lime-300 text-lg font-black text-emerald-950">L</span>
      <span className="min-w-0">
        <span className="block truncate text-xs font-extrabold tracking-[0.13em] text-emerald-950">LIGA MUDA</span>
        {!compact && <span className="mt-0.5 block text-[10px] font-medium tracking-[0.2em] text-slate-500">PESAWARAN</span>}
      </span>
    </Link>
  );
}

function Avatar({ initials, small = false }: { initials: string; small?: boolean }) {
  return <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-lime-300 font-bold text-emerald-950 ${small ? "size-8 text-[11px]" : "size-10 text-sm"}`}>{initials}</span>;
}

function NavIcon({ name }: { name: (typeof navigation)[number]["icon"] }) {
  const paths = {
    home: "m3 9 9-7 9 7v11a1 1 0 0 1-1 1h-6v-7H10v7H4a1 1 0 0 1-1-1z",
    matches: "M8 3v4 M16 3v4 M4 9h16 M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
    profile: "M20 21a8 8 0 0 0-16 0m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
    documents: "M6 3h8l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm8 0v5h5M8 13h8M8 17h8",
    account: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0",
  };
  return <svg aria-hidden="true" className="size-[18px] shrink-0" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.65" viewBox="0 0 24 24"><path d={paths[name]} /></svg>;
}

function isActivePath(pathname: string, href: string) {
  if (href === "/player") return pathname === href;
  if (href === "/player/profile") return pathname === href || pathname.startsWith(`${href}/`);
  return pathname === href;
}

function getPageTitle(pathname: string) {
  if (pathname === "/player/profile/edit") return "Edit biodata";
  const item = navigation.find((entry) => entry.href === pathname);
  return item?.label ?? "Portal Player";
}
