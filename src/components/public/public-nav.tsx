"use client";

import Link from "next/link";
import { useState } from "react";

const links = [
  { href: "#beranda", label: "Beranda" },
  { href: "#kategori", label: "Kategori usia" },
  { href: "#kompetisi", label: "Kompetisi" },
  { href: "/matches", label: "Jadwal" },
  { href: "#klub", label: "Klub" },
  { href: "#berita", label: "Berita" },
] as const;

export default function PublicNav() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="relative z-30 border-b border-white/10 bg-[#08172c] text-white">
      <div className="mx-auto flex h-[76px] max-w-[1320px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          aria-label="Liga Muda Pesawaran — Beranda"
          className="flex min-w-0 shrink items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
          href="#beranda"
          onClick={() => setMenuOpen(false)}
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-[15px] bg-sky-400 text-[#07172c] shadow-[0_8px_24px_rgba(56,189,248,0.2)]">
            <Crest />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[11px] font-black tracking-[0.17em] sm:text-xs">LIGA MUDA</span>
            <span className="mt-0.5 block truncate text-[9px] font-semibold tracking-[0.22em] text-slate-300 sm:text-[10px]">PESAWARAN</span>
          </span>
        </Link>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-8 md:flex">
          {links.map((link, index) => (
            <a
              className={`rounded-md text-sm transition hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${index === 0 ? "font-semibold text-white" : "font-medium text-slate-300"}`}
              href={link.href}
              key={link.href}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Link className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-sky-400 px-3.5 text-xs font-bold text-[#07172c] transition hover:bg-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#08172c] sm:px-4 sm:text-sm" href="/login">
            Login <ArrowIcon />
          </Link>
          <button
            aria-controls="mobile-primary-navigation"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            className="inline-flex size-10 items-center justify-center rounded-xl border border-white/15 text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 md:hidden"
            onClick={() => setMenuOpen((open) => !open)}
            type="button"
          >
            {menuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav aria-label="Navigasi utama mobile" className="absolute inset-x-0 top-full border-b border-white/10 bg-[#0d203a] px-4 py-3 shadow-xl md:hidden" id="mobile-primary-navigation">
          <ul className="mx-auto max-w-[1320px] space-y-1">
            {links.map((link) => (
              <li key={link.href}>
                <a
                  className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-200 transition hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}

function Crest() {
  return (
    <svg aria-hidden="true" className="size-7" fill="none" viewBox="0 0 32 32">
      <path d="M6 5.5 16 2l10 3.5v9.2c0 6.1-4.2 11.2-10 14.1C10.2 25.9 6 20.8 6 14.7V5.5Z" fill="currentColor" />
      <path d="m16 8 4 2.9-1.5 4.7h-5L12 10.9 16 8Zm-4 3h-4m14 0h-4m-8 0 3 4.6m10-4.6-3 4.6M13.5 15.6l-1.8 5.2m6.8-5.2 1.8 5.2M11 20.8l5-2.4 5 2.4" stroke="#08172c" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" />
    </svg>
  );
}

function ArrowIcon() {
  return <svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 20 20"><path d="M4 10h11m-4-4 4 4-4 4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" /></svg>;
}

function MenuIcon() {
  return <svg aria-hidden="true" className="size-5" fill="none" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /></svg>;
}

function CloseIcon() {
  return <svg aria-hidden="true" className="size-5" fill="none" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /></svg>;
}
