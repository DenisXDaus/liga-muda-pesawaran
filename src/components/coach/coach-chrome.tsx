"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export default function CoachChrome({ name, email, children }: { name?: string | null; email?: string | null; children: ReactNode }) {
  const pathname = usePathname();
  const navItems = [{ href: "/coach", label: "Dashboard" }, { href: "/coach/players", label: "Pemain" }, { href: "/coach/profile", label: "Profil saya" }];
  return <div className="min-h-screen bg-slate-50"><header className="border-b border-slate-200 bg-white px-5 py-4 sm:px-8"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4"><div><Link className="text-sm font-extrabold tracking-[0.15em] text-emerald-950" href="/coach">LIGA MUDA PESAWARAN</Link><p className="mt-1 text-xs text-slate-500">Ruang Coach</p></div><div className="flex items-center gap-3"><div className="hidden text-right sm:block"><p className="text-sm font-semibold text-slate-800">{name || "Coach"}</p><p className="text-xs text-slate-500">{email}</p></div><button className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700" onClick={() => void signOut({ redirectTo: "/login" })} type="button">Keluar</button></div><nav aria-label="Navigasi Coach" className="order-3 flex w-full gap-2 border-t border-slate-100 pt-3 sm:order-none sm:w-auto sm:border-0 sm:pt-0">{navItems.map((item) => { const active = item.href === "/coach" ? pathname === item.href : pathname.startsWith(item.href); return <Link aria-current={active ? "page" : undefined} className={`rounded-lg px-3 py-2 text-sm font-semibold ${active ? "bg-emerald-50 text-emerald-900" : "text-slate-600 hover:bg-slate-50"}`} href={item.href} key={item.href}>{item.label}</Link>; })}</nav></div></header><main className="mx-auto max-w-6xl px-4 py-8 sm:px-8">{children}</main></div>;
}
