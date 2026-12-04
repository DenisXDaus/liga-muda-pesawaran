import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import PlayerPortalShell from "@/components/player/player-portal-shell";
import { getPlayerPortalProfile } from "@/app/player/_components/player-portal-data";

export default function PlayerHomePage() {
  return <Suspense fallback={<PlayerDashboardLoading />}><PlayerDashboard /></Suspense>;
}

async function PlayerDashboard() {
  await connection();
  const player = await getPlayerPortalProfile();
  const profileReady = Boolean(player.fullName && player.birthDate && player.school && player.guardianName);
  const documentTypes = ["DIPLOMA", "REPORT_CARD", "BIRTH_CERTIFICATE", "FAMILY_CARD", "NIS_SUPPORT"];
  const documents = new Map<(typeof player.documents)[number]["type"], (typeof player.documents)[number]>();
  for (const document of player.documents) if (!documents.has(document.type)) documents.set(document.type, document);
  const currentDocuments = [...documents.values()];
  const approved = currentDocuments.filter(({ status }) => status === "APPROVED").length;
  const pending = currentDocuments.filter(({ status }) => status === "PENDING").length;
  const rejected = currentDocuments.filter(({ status }) => status === "REJECTED").length;
  const missing = Math.max(0, documentTypes.length - documents.size);

  return <PlayerPortalShell name={player.fullName} email={player.accountEmail} clubName={player.club.name}>
    <div className="space-y-6 lg:space-y-8">
      <section className="overflow-hidden rounded-3xl bg-[#123d2e] text-white shadow-sm">
        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:p-10">
          <div className="flex min-w-0 items-center gap-4 sm:gap-6">
            <PlayerPhoto name={player.fullName} url={player.photoUrl} />
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-[0.15em] text-lime-300">DASHBOARD PEMAIN</p>
              <h2 className="mt-2 break-words text-2xl font-semibold tracking-tight sm:text-3xl">Halo, {player.fullName}</h2>
              <p className="mt-2 text-sm text-emerald-100">Pantau profil dan berkas pendaftaranmu di sini.</p>
              <p className="mt-4 inline-flex max-w-full items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white"><span aria-hidden="true" className="size-1.5 rounded-full bg-lime-300" />{player.club.name}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link className="inline-flex min-h-11 items-center justify-center rounded-xl bg-lime-300 px-4 text-sm font-bold text-emerald-950 transition hover:bg-lime-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#123d2e]" href={profileReady ? "/player/documents" : "/player/profile/edit"}>{profileReady ? "Lanjutkan ke dokumen" : "Lengkapi biodata"}</Link>
            <Link className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/25 px-4 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300" href="/player/profile">Lihat profil</Link>
          </div>
        </div>
      </section>

      <section aria-label="Status kelengkapan" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatusCard label="Biodata" value={profileReady ? "Lengkap" : "Perlu dilengkapi"} detail={profileReady ? "Informasi utama sudah terisi" : "Lengkapi data diri dan sekolah"} good={profileReady} href={profileReady ? "/player/profile" : "/player/profile/edit"} />
        <StatusCard label="Dokumen" value={`${documents.size} dari 5`} detail={missing ? `${missing} jenis dokumen belum diunggah` : "Semua jenis dokumen sudah tersedia"} good={!missing} href="/player/documents" />
        <StatusCard label="Menunggu pemeriksaan" value={String(pending)} detail="Dokumen yang sedang ditinjau Admin" href="/player/documents" />
        <StatusCard label="Perlu diperbaiki" value={String(rejected)} detail={rejected ? "Baca catatan lalu unggah pengganti" : "Tidak ada dokumen yang perlu diperbaiki"} good={!rejected} href="/player/documents" />
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-xs font-semibold tracking-[0.12em] text-emerald-800">PEMERIKSAAN DOKUMEN</p><h3 className="mt-1 text-lg font-semibold text-slate-950">Ringkasan verifikasi</h3></div>
            <Link className="text-sm font-semibold text-emerald-800 hover:underline" href="/player/documents">Buka dokumen</Link>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3">
            <Count label="Disetujui" count={approved} tone="green" />
            <Count label="Menunggu" count={pending} tone="amber" />
            <Count label="Perbaikan" count={rejected} tone="rose" />
          </div>
          <p className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600">Keputusan akhir dokumen dilakukan oleh Admin. Jika ada catatan perbaikan, unggah dokumen pengganti melalui halaman Dokumen Saya.</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <p className="text-xs font-semibold tracking-[0.12em] text-emerald-800">LANGKAH BERIKUTNYA</p>
          <h3 className="mt-1 text-lg font-semibold text-slate-950">Data kamu, tetap terjaga</h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">Profil dan dokumen hanya tersedia bagi kamu serta petugas berwenang untuk proses liga.</p>
          <Link className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#123d2e] px-4 text-sm font-semibold text-white transition hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800 focus-visible:ring-offset-2" href={profileReady ? "/player/documents" : "/player/profile/edit"}>{profileReady ? "Periksa kelengkapan dokumen" : "Lengkapi profil saya"}</Link>
        </div>
      </section>
    </div>
  </PlayerPortalShell>;
}

function PlayerPhoto({ name, url }: { name: string; url: string | null }) {
  const safeUrl = safePhotoUrl(url);
  if (!safeUrl) return <span aria-hidden="true" className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-lime-300 text-2xl font-bold text-emerald-950 sm:size-20">{name.trim().charAt(0).toUpperCase() || "P"}</span>;
  // Player photo URLs are user-managed external URLs and aren't configured for Next Image optimization.
  // eslint-disable-next-line @next/next/no-img-element -- Player photo URLs are user-managed external URLs and aren't configured for Next Image optimization.
  return <img alt={`Foto ${name}`} className="size-16 shrink-0 rounded-2xl border border-white/20 object-cover sm:size-20" referrerPolicy="no-referrer" src={safeUrl} />;
}

function StatusCard({ label, value, detail, good, href }: { label: string; value: string; detail: string; good?: boolean; href: string }) {
  return <Link className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800" href={href}>
    <span className="flex items-center justify-between gap-3"><span className="text-sm font-medium text-slate-600">{label}</span>{good !== undefined && <span className={`size-2.5 rounded-full ${good ? "bg-emerald-500" : "bg-amber-500"}`} />}</span>
    <span className="mt-3 block break-words text-xl font-semibold tracking-tight text-slate-950">{value}</span>
    <span className="mt-1 block min-h-10 text-xs leading-5 text-slate-500">{detail}</span>
    <span className="mt-2 block text-xs font-semibold text-emerald-800 group-hover:underline">Lihat detail →</span>
  </Link>;
}

function Count({ label, count, tone }: { label: string; count: number; tone: "green" | "amber" | "rose" }) {
  const colors = { green: "bg-emerald-50 text-emerald-900", amber: "bg-amber-50 text-amber-900", rose: "bg-rose-50 text-rose-900" };
  return <div className={`min-w-0 rounded-xl p-3 sm:p-4 ${colors[tone]}`}><p className="text-2xl font-semibold">{count}</p><p className="mt-1 truncate text-xs font-medium">{label}</p></div>;
}

function PlayerDashboardLoading() { return <div className="min-h-80 animate-pulse rounded-3xl bg-slate-200" />; }
function safePhotoUrl(value: string | null) { try { const url = new URL(value ?? ""); return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null; } catch { return null; } }
