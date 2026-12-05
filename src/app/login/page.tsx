import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getSession } from "@/lib/auth";
import LoginForm from "./login-form";

export const metadata: Metadata = {
  title: "Masuk | Liga Muda Pesawaran",
  description: "Masuk ke portal Liga Muda Pesawaran.",
};

const dashboardByRole = {
  ADMIN: "/admin",
  COACH: "/coach",
  PLAYER: "/player",
} as const;

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#f4f7f4] px-4">
          <p className="text-sm font-medium text-emerald-900" role="status">Memuat portal Liga Muda Pesawaran…</p>
        </main>
      }
    >
      <LoginContent />
    </Suspense>
  );
}

async function LoginContent() {
  await connection();
  const session = await getSession();
  const role = session?.user?.role;

  if (role && role in dashboardByRole) {
    redirect(dashboardByRole[role as keyof typeof dashboardByRole]);
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f4f7f4] px-4 py-10 text-slate-900 sm:px-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-40 h-96 w-96 rounded-full bg-emerald-200/50 blur-3xl" />
        <div className="absolute -bottom-48 -right-24 h-120 w-120 rounded-full bg-lime-200/40 blur-3xl" />
        <div className="absolute inset-0 opacity-[0.035] bg-[linear-gradient(#123d2e_1px,transparent_1px),linear-gradient(90deg,#123d2e_1px,transparent_1px)]" />
      </div>

      <div className="relative grid w-full max-w-5xl overflow-hidden rounded-4xl border border-white/80 bg-white shadow-[0_28px_90px_-38px_rgba(15,55,38,0.3)] lg:grid-cols-[1fr_0.92fr]">
        <section className="relative hidden min-h-155 flex-col justify-between overflow-hidden bg-[#123d2e] p-12 text-white lg:flex">
          <div aria-hidden="true" className="absolute inset-0">
            <div className="absolute -right-20 top-20 h-80 w-80 rounded-full border border-white/10" />
            <div className="absolute -right-8 top-32 h-56 w-56 rounded-full border border-white/10" />
            <div className="absolute -bottom-28 -left-16 h-80 w-80 rounded-full bg-emerald-500/20 blur-2xl" />
            <div className="absolute bottom-14 right-12 h-44 w-44 rotate-12 rounded-[2.5rem] border border-lime-200/20 bg-lime-200/5" />
          </div>
          <div className="relative flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-300 text-[#123d2e]">
              <span aria-hidden="true" className="text-2xl font-black">L</span>
            </div>
            <div>
              <p className="text-sm font-bold tracking-[0.16em]">LIGA MUDA</p>
              <p className="text-xs tracking-[0.22em] text-emerald-100/75">PESAWARAN</p>
            </div>
          </div>

          <div className="relative max-w-md">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium tracking-wide text-lime-100">
              <span className="h-1.5 w-1.5 rounded-full bg-lime-300" />
              PORTAL RESMI LIGA
            </p>
            <h1 className="text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">
              Satu lapangan.
              <br />
              <span className="text-lime-300">Banyak kemungkinan.</span>
            </h1>
            <p className="mt-5 max-w-sm text-base leading-7 text-emerald-50/75">
              Ruang kerja untuk membina talenta muda dan menggerakkan sepak bola Pesawaran.
            </p>
          </div>

          <div className="relative flex items-center justify-between border-t border-white/15 pt-5 text-xs text-emerald-100/60">
            <span>OLAHRAGA · PERTUMBUHAN · KEBERSAMAAN</span>
            <span className="font-semibold tracking-widest">LMP</span>
          </div>
        </section>

        <section className="flex min-h-150 flex-col justify-center px-6 py-10 sm:px-12 lg:px-14">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#123d2e] text-lime-300">
              <span aria-hidden="true" className="text-xl font-black">L</span>
            </div>
            <div>
              <p className="text-sm font-bold tracking-[0.16em] text-[#123d2e]">LIGA MUDA</p>
              <p className="text-xs tracking-[0.22em] text-slate-500">PESAWARAN</p>
            </div>
          </div>
          <div className="mb-8">
            <p className="mb-3 text-xs font-bold tracking-[0.2em] text-emerald-800">SELAMAT DATANG KEMBALI</p>
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900">Masuk ke akun</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">Gunakan email dan kata sandi akun Liga Muda Pesawaran Anda.</p>
          </div>
          <LoginForm />
          <p className="mt-8 text-center text-xs leading-5 text-slate-400">
            Akses hanya untuk akun resmi yang telah terdaftar oleh pengelola liga.
          </p>
        </section>
      </div>
    </main>
  );
}
