import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import ConfirmActionButton from "@/components/admin/confirm-action-button";
import { deleteClubAction, setClubActiveAction } from "../actions";
import { getClubById } from "@/lib/dal/clubs";

type ClubDetailPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ updated?: string; logoCleanup?: string }>;
};

export default function ClubDetailPage({ params, searchParams }: ClubDetailPageProps) {
  return (
    <Suspense fallback={<ClubDetailLoading />}>
      <ClubDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ClubDetailContent({ params, searchParams }: ClubDetailPageProps) {
  await connection();

  const [{ id }, query] = await Promise.all([params, searchParams]);
  const club = await getClubById(id);

  if (!club) {
    notFound();
  }

  const activeCoachCount = new Set(
    club.assignments
      .filter((assignment) => assignment.endedAt === null)
      .map((assignment) => assignment.coachId),
  ).size;
  const setStatus = setClubActiveAction.bind(null, club.id, !club.isActive);
  const deleteClub = deleteClubAction.bind(null, club.id);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {query.updated === "1" && (
        <p
          className={`rounded-xl border p-3 text-sm ${query.logoCleanup === "pending" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}
          role={query.logoCleanup === "pending" ? "alert" : "status"}
        >
          {query.logoCleanup === "pending"
            ? "Perubahan klub berhasil disimpan, tetapi logo lama belum berhasil dibersihkan dari penyimpanan. Hubungi Admin untuk pembersihan ulang."
            : "Perubahan klub berhasil disimpan."}
        </p>
      )}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-2 text-sm"
      >
        <Link
          className="font-medium text-slate-500 transition hover:text-emerald-900"
          href="/admin/clubs"
        >
          Manajemen Klub
        </Link>
        <span aria-hidden="true" className="text-slate-300">
          /
        </span>
        <span aria-current="page" className="font-semibold text-slate-800">
          Detail Klub
        </span>
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
          href="/admin/clubs"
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
            <path d="m15 18-6-6 6-6 M9 12h12" />
          </svg>
          Kembali ke daftar klub
        </Link>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/admin/clubs/${club.id}/edit`}
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
          >
            Edit Klub
          </Link>
          <ConfirmActionButton
            action={setStatus}
            className={club.isActive
              ? "rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
              : "rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50"}
            confirmation={club.isActive
              ? "Nonaktifkan klub ini? Data, penugasan, dan riwayat kompetisinya tetap tersimpan."
              : "Aktifkan kembali klub ini?"}
          >
            {club.isActive ? "Nonaktifkan klub" : "Aktifkan klub"}
          </ConfirmActionButton>
          <ConfirmActionButton action={deleteClub} className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50" confirmation="Hapus permanen klub? Jika masih memiliki pemain, penugasan Coach, atau riwayat kompetisi, penghapusan akan ditolak dan data tetap utuh." successMessage="Klub berhasil dihapus." removedHref="/admin/clubs" removedLabel="Kembali ke daftar klub">Hapus klub</ConfirmActionButton>
        </div>
      </div>

      <section
        aria-labelledby="club-profile-heading"
        className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/2"
      >
        <div className="h-2 bg-linear-to-r from-[#123d2e] via-emerald-700 to-lime-300" />
        <div className="flex flex-col gap-6 p-5 sm:flex-row sm:items-start sm:p-7">
          <ClubLogo logoUrl={club.logoUrl} name={club.name} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1
                id="club-profile-heading"
                className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl"
              >
                {club.name}
              </h1>
              <StatusBadge active={club.isActive} />
            </div>
            <p className="mt-2 flex items-center gap-2 text-sm text-slate-500">
              <svg
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-emerald-800"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.7"
                viewBox="0 0 24 24"
              >
                <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
              {club.city?.trim() || "Kota belum diisi"}
            </p>
            <div className="mt-5 max-w-3xl">
              <p className="text-[10px] font-bold tracking-[0.16em] text-emerald-800">
                DESKRIPSI
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                {club.description?.trim() || "Belum ada deskripsi klub."}
              </p>
            </div>
            <p className="mt-5 text-xs text-slate-400">
              Terdaftar sejak {formatDate(club.createdAt)}
            </p>
          </div>
        </div>
      </section>

      <section
        aria-label="Ringkasan klub"
        className="grid gap-4 sm:grid-cols-3"
      >
        <SummaryCard
          label="Pemain"
          value={club.players.length}
          icon="players"
        />
        <SummaryCard
          label="Pelatih aktif"
          value={activeCoachCount}
          icon="coaches"
        />
        <SummaryCard
          label="Kompetisi diikuti"
          value={club.entries.length}
          icon="competitions"
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <DetailSection
          count={club.assignments.length}
          description="Riwayat penugasan pelatih di klub ini."
          title="Pelatih"
        >
          {club.assignments.length === 0 ? (
            <EmptyState message="Belum ada penugasan pelatih untuk klub ini." />
          ) : (
            <div className="divide-y divide-slate-100">
              {club.assignments.map((assignment) => (
                <article
                  key={`${assignment.coachId}-${assignment.startedAt.toISOString()}`}
                  className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-sm font-bold text-emerald-900"
                    >
                      {getInitials(assignment.coach.user.fullName)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {assignment.coach.user.fullName}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {assignment.role === "HEAD_COACH"
                          ? "Pelatih Kepala"
                          : "Asisten Pelatih"}
                      </p>
                    </div>
                  </div>
                  <div className="sm:text-right">
                    <span
                      className={
                        assignment.endedAt === null
                          ? "inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800"
                          : "inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600"
                      }
                    >
                      {assignment.endedAt === null ? "Aktif" : "Selesai"}
                    </span>
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      Mulai {formatDate(assignment.startedAt)}
                      {assignment.endedAt
                        ? ` · Berakhir ${formatDate(assignment.endedAt)}`
                        : ""}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </DetailSection>

        <DetailSection
          count={club.entries.length}
          description="Keikutsertaan klub pada kompetisi dan musim."
          title="Kompetisi"
        >
          {club.entries.length === 0 ? (
            <EmptyState message="Klub ini belum terdaftar pada kompetisi mana pun." />
          ) : (
            <div className="space-y-3">
              {club.entries.map((entry) => (
                <article
                  key={entry.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <Link className="text-sm font-semibold text-slate-800 hover:text-emerald-800 hover:underline" href={`/admin/competitions/${entry.competition.id}`}>
                        {entry.competition.name}
                      </Link>
                      <p className="mt-1 text-xs text-slate-500">
                        {entry.competition.season.name}{" "}
                        <span aria-hidden="true">·</span>{" "}
                        {entry.competition.ageCategory.name}
                      </p>
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200">
                      {registrationStatusLabel(entry.status)}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </DetailSection>

        <DetailSection
          className="xl:col-span-2"
          count={club.players.length}
          description="Profil pemain yang terhubung dengan klub."
          title="Pemain"
        >
          {club.players.length === 0 ? (
            <EmptyState message="Belum ada pemain yang terdaftar pada klub ini." />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-170 border-collapse text-left">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-3">Nama pemain</th>
                    <th className="px-4 py-3">Posisi</th>
                    <th className="px-4 py-3">Nomor punggung</th>
                    <th className="px-4 py-3">Kategori / kompetisi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {club.players.map((player) => (
                    <tr key={player.id}>
                      <td className="px-4 py-3.5 text-sm font-semibold text-slate-800">
                        {player.fullName}
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600">
                        {player.position?.trim() || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-sm tabular-nums text-slate-600">
                        {player.jerseyNumber ?? "—"}
                      </td>
                      <td className="px-4 py-3.5">
                        {player.registrations.length === 0 ? (
                          <span className="text-xs text-slate-400">
                            Belum terdaftar di kompetisi
                          </span>
                        ) : (
                          <div className="flex max-w-lg flex-wrap gap-1.5">
                            {player.registrations.map((registration, index) => (
                              <span
                                key={`${registration.competition.name}-${registration.competition.season.name}-${index}`}
                                className="inline-flex flex-wrap items-center gap-x-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] text-emerald-900"
                                title={competitionPlayerStatusLabel(
                                  registration.status,
                                )}
                              >
                                <span className="font-medium">
                                  {registration.competition.ageCategory.name}
                                </span>
                                <span
                                  aria-hidden="true"
                                  className="text-emerald-800/50"
                                >
                                  ·
                                </span>
                                <span>{registration.competition.name}</span>
                                <span className="text-emerald-800/65">
                                  ({registration.competition.season.name})
                                </span>
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DetailSection>
      </section>
    </div>
  );
}

function ClubLogo({ logoUrl, name }: { logoUrl: string | null; name: string }) {
  const safeLogoUrl = getHttpUrl(logoUrl);

  return (
    <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-emerald-900/5 bg-emerald-50 text-emerald-900">
      {safeLogoUrl ? (
        // External logo URLs are user-provided and are intentionally displayed without Next image optimization.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt={`Logo ${name}`}
          className="h-full w-full object-contain p-2"
          height={96}
          loading="eager"
          referrerPolicy="no-referrer"
          src={safeLogoUrl}
          width={96}
        />
      ) : (
        <svg
          aria-hidden="true"
          className="h-10 w-10"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.4"
          viewBox="0 0 24 24"
        >
          <path d="M3 21h18 M5 21V7l7-4 7 4v14 M9 9h.01 M15 9h.01 M9 13h.01 M15 13h.01 M10 21v-4h4v4" />
        </svg>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: "players" | "coaches" | "competitions";
}) {
  const paths = {
    players:
      "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 8v6 M23 11h-6",
    coaches:
      "M12 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M5 21a7 7 0 0 1 14 0 M19 8l1.5 1.5L23 7",
    competitions:
      "M8 21h8 M12 17v4 M7 4h10v5a5 5 0 0 1-10 0V4z M7 6H4v2a4 4 0 0 0 4 4 M17 6h3v2a4 4 0 0 1-4 4",
  };

  return (
    <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-900/2">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
          <svg
            aria-hidden="true"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.7"
            viewBox="0 0 24 24"
          >
            <path d={paths[icon]} />
          </svg>
        </span>
      </div>
      <p className="mt-4 text-3xl font-semibold tracking-tight text-slate-900">
        {new Intl.NumberFormat("id-ID").format(value)}
      </p>
      <p className="mt-1 text-xs text-slate-400">Data saat ini</p>
    </article>
  );
}

function DetailSection({
  title,
  description,
  count,
  className = "",
  children,
}: {
  title: string;
  description: string;
  count: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={`rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-900/2 sm:p-6 ${className}`}
    >
      <div className="mb-5 flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">
            {title}
          </h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-600">
          {new Intl.NumberFormat("id-ID").format(count)}
        </span>
      </div>
      {children}
    </section>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex min-h-32 flex-col items-center justify-center rounded-xl bg-slate-50/80 px-4 py-6 text-center">
      <span
        aria-hidden="true"
        className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-slate-400 ring-1 ring-slate-200"
      >
        <svg
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
          viewBox="0 0 24 24"
        >
          <path d="M12 8v4l2.5 2.5 M21 12a9 9 0 1 1-2.64-6.36" />
        </svg>
      </span>
      <p className="mt-3 text-xs leading-5 text-slate-500">{message}</p>
    </div>
  );
}

function StatusBadge({ active }: { active: boolean }) {
  return (
    <span
      className={
        active
          ? "inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-700/10"
          : "inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-500/10"
      }
    >
      <span
        className={
          active
            ? "h-1.5 w-1.5 rounded-full bg-emerald-600"
            : "h-1.5 w-1.5 rounded-full bg-slate-400"
        }
      />
      {active ? "Aktif" : "Nonaktif"}
    </span>
  );
}

function getHttpUrl(value: string | null) {
  if (!value) return null;

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeZone: "Asia/Jakarta",
  }).format(value);
}

function getInitials(value: string) {
  return value
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function registrationStatusLabel(status: string) {
  const labels: Record<string, string> = {
    PENDING: "Menunggu",
    APPROVED: "Disetujui",
    REJECTED: "Ditolak",
    WITHDRAWN: "Mengundurkan diri",
  };
  return labels[status] ?? status;
}

function ClubDetailLoading() {
  return (
    <div className="space-y-6" role="status" aria-label="Memuat detail klub">
      <div className="h-10 w-56 animate-pulse rounded-lg bg-slate-200/70" />
      <div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
      <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}

function competitionPlayerStatusLabel(status: string) {
  const labels: Record<string, string> = {
    ACTIVE: "Aktif",
    SUSPENDED: "Ditangguhkan",
    WITHDRAWN: "Mengundurkan diri",
  };
  return labels[status] ?? status;
}
