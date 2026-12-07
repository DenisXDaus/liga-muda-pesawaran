import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import PublicHomeContent from "@/components/public/public-home-content";
import PublicNav from "@/components/public/public-nav";
import { getPublicHomeData } from "@/lib/dal/public-home";

export default function Home() {
  return (
    <div className="min-h-screen bg-white">
      <PublicNav />
      <Suspense fallback={<HomeLoading />}>
        <LandingContent />
      </Suspense>
      <PublicFooter />
    </div>
  );
}

async function LandingContent() {
  await connection();
  const data = await getPublicHomeData();
  return <PublicHomeContent data={data} />;
}

function HomeLoading() {
  return (
    <main aria-busy="true" aria-label="Memuat informasi Liga Muda Pesawaran" className="animate-pulse">
      <div className="min-h-[32rem] bg-[#08172c] sm:min-h-[38rem]" />
      <div className="mx-auto -mt-1 grid max-w-[1320px] grid-cols-2 gap-px bg-slate-200 px-4 sm:grid-cols-4 sm:px-6 lg:px-8">
        {Array.from({ length: 4 }, (_, index) => <div className="h-24 bg-white" key={index} />)}
      </div>
      <div className="mx-auto max-w-[1320px] space-y-4 px-4 py-16 sm:px-6 lg:px-8"><div className="h-4 w-36 rounded bg-slate-200" /><div className="h-8 w-72 max-w-full rounded bg-slate-200" /><div className="h-4 w-full max-w-lg rounded bg-slate-100" /></div>
    </main>
  );
}

function PublicFooter() {
  return (
    <footer className="bg-[#08172c] text-white">
      <div className="mx-auto grid max-w-[1320px] gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1fr_auto] md:items-end lg:px-8">
        <div>
          <Link className="inline-flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300" href="#beranda">
            <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-xl bg-sky-400 text-sm font-black text-[#07172c]">LMP</span>
            <span><span className="block text-xs font-bold tracking-[0.16em]">LIGA MUDA PESAWARAN</span><span className="mt-1 block text-[10px] text-slate-400">Platform kompetisi sepak bola usia muda</span></span>
          </Link>
          <p className="mt-4 max-w-xl text-xs leading-5 text-slate-400">Menyediakan informasi kompetisi, klub, jadwal, dan hasil resmi untuk komunitas sepak bola usia muda di Pesawaran.</p>
        </div>
        <nav aria-label="Navigasi footer" className="flex flex-wrap gap-x-5 gap-y-3 text-xs font-medium text-slate-300">
          <a className="rounded hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300" href="#kompetisi">Kompetisi</a>
          <a className="rounded hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300" href="#kategori">Kategori usia</a>
          <a className="rounded hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300" href="#klub">Klub</a>
          <a className="rounded hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300" href="#berita">Berita</a>
          <Link className="rounded hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300" href="/login">Login</Link>
        </nav>
        <p className="border-t border-white/10 pt-5 text-[10px] text-slate-500 md:col-span-2">© Liga Muda Pesawaran</p>
      </div>
    </footer>
  );
}
