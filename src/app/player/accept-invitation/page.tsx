import Link from "next/link";
import { Suspense } from "react";
import InvitationForm from "./invitation-form";

export const metadata = { robots: { index: false, follow: false } };

export default function AcceptInvitationPage({ searchParams }: PageProps<"/player/accept-invitation">) {
  return <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10"><Suspense fallback={<div className="h-80 w-full max-w-lg animate-pulse rounded-3xl bg-white" />}><InvitationContent searchParams={searchParams} /></Suspense></main>;
}

async function InvitationContent({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-9"><p className="text-[10px] font-bold tracking-[0.2em] text-emerald-800">LIGA MUDA PESAWARAN</p><h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">Aktifkan akun Player</h1><p className="mt-2 text-sm leading-6 text-slate-500">Gunakan undangan resmi dari Coach atau Admin untuk membuat akun.</p>{token && token.length <= 256 ? <InvitationForm token={token} /> : <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Tautan undangan tidak valid atau tidak lengkap.</p>}<Link className="mt-5 inline-block text-sm font-semibold text-emerald-800 hover:underline" href="/login">Kembali ke login</Link></section>;
}
