import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { requireCoach } from "@/lib/coach-auth";
import CoachChrome from "@/components/coach/coach-chrome";

export default function CoachLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-slate-50"><p className="text-sm text-slate-600">Memeriksa akses Coach...</p></main>}><AuthorizedCoach>{children}</AuthorizedCoach></Suspense>;
}
async function AuthorizedCoach({ children }: { children: ReactNode }) {
  await connection(); const coach = await requireCoach();
  return <CoachChrome name={coach.name} email={coach.email}>{children}</CoachChrome>;
}
