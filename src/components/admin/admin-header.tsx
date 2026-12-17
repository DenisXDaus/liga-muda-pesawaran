"use client";

import { signOut } from "next-auth/react";
import type { AdminActiveSection } from "@/components/admin/admin-sidebar";

type AdminHeaderProps = {
  activeSection: AdminActiveSection;
  name: string | null | undefined;
  email: string | null | undefined;
  onOpenMobile?: () => void;
};

const pageTitleBySection: Record<AdminActiveSection, string> = {
  overview: "Overview",
  clubs: "Manajemen Klub",
  coaches: "Manajemen Coach",
  referees: "Manajemen Wasit",
  players: "Manajemen Pemain",
  ageCategories: "Kategori Usia",
  seasons: "Manajemen Musim",
  competitions: "Kompetisi",
  registrations: "Verifikasi Pendaftaran",
  matches: "Jadwal & Pertandingan",
  live: "Live Match Center",
  standings: "Klasemen Resmi",
  stats: "Statistik Pemain",
  other: "Panel Admin",
};

export default function AdminHeader({
  activeSection,
  name,
  email,
  onOpenMobile,
}: AdminHeaderProps) {
  const resolvedPageTitle = pageTitleBySection[activeSection] ?? "Panel Admin";
  const displayName = name?.trim() || "Admin";
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 flex min-h-[76px] items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur sm:px-8 lg:px-10">
      <div className="flex min-w-0 items-center gap-3">
        {onOpenMobile && (
          <button
            aria-label="Buka menu navigasi"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
            onClick={onOpenMobile}
            type="button"
          >
            <svg aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" viewBox="0 0 24 24">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        )}
        <div className="min-w-0">
          <p className="text-[10px] font-bold tracking-[0.18em] text-emerald-800">
            LIGA MUDA PESAWARAN
          </p>
          <h1 className="mt-1 truncate text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
            {resolvedPageTitle}
          </h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        <div className="hidden text-right sm:block">
          <p className="max-w-48 truncate text-sm font-semibold text-slate-800">
            {displayName}
          </p>
          <p className="max-w-48 truncate text-xs text-slate-500">
            {email || "Email tidak tersedia"}
          </p>
        </div>
        <div
          aria-hidden="true"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-900 ring-1 ring-emerald-900/5"
        >
          {initials || "A"}
        </div>
        <button
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
          onClick={() => void signOut({ redirectTo: "/login" })}
          type="button"
        >
          <svg
            aria-hidden="true"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.8"
            viewBox="0 0 24 24"
          >
            <path d="M10 17l5-5-5-5 M15 12H3 M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
          </svg>
          <span className="hidden sm:inline">Keluar</span>
          <span className="sr-only sm:hidden">Keluar</span>
        </button>
      </div>
    </header>
  );
}
