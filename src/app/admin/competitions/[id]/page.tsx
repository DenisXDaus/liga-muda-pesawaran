import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { CompetitionPlayerStatus, CompetitionStatus, RegistrationStatus, SeasonStatus } from "@/generated/prisma/enums";
import { MIN_CLUB_ACTIVE_PLAYERS } from "@/lib/club-readiness";
import { isAssignableAgeCategory } from "@/lib/coach-age-category-rules";
import { isCompetitionRegistrationOpen } from "@/lib/competition-rules";
import { getPlayerRegistrationMissingData } from "@/lib/competition-registration";
import { getCompetitionById, getCompetitionClubOptions, getEligiblePlayersForCompetition } from "@/lib/dal/season-competitions";
import CompetitionActions from "../_components/competition-actions";
import { AddClubForm, AddPlayerForm, CompetitionClubStatus } from "../_components/competition-participants";
import CompetitionPlayerStatusControl from "../_components/competition-player-status";

const competitionLabels: Record<CompetitionStatus, string> = { DRAFT: "Draf", REGISTRATION: "Pendaftaran", ACTIVE: "Aktif", COMPLETED: "Selesai", CANCELLED: "Dibatalkan" };
const registrationLabels: Record<RegistrationStatus, string> = { PENDING: "Menunggu", APPROVED: "Disetujui", REJECTED: "Ditolak", WITHDRAWN: "Ditarik" };

export default function CompetitionDetailPage({ params, searchParams }: PageProps<"/admin/competitions/[id]">) {
  return <Suspense fallback={<DetailLoading />}><CompetitionDetail params={params} searchParams={searchParams} /></Suspense>;
}

async function CompetitionDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; updated?: string }> }) {
  await connection();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const competition = await getCompetitionById(id);
  if (!competition) notFound();
  const [clubOptions, eligible] = await Promise.all([getCompetitionClubOptions(id), getEligiblePlayersForCompetition(id)]);
  const participantCount = competition.clubs.length + competition.players.length + competition._count.matches + competition._count.standings + competition._count.adjustments;
  const approvedClubCount = competition.clubs.filter((entry) => entry.status === RegistrationStatus.APPROVED).length;
  const registrationRange = formatPeriod(competition.registrationStartAt, competition.registrationEndAt);
  const canAddClub = competition.status === CompetitionStatus.DRAFT ||
    isCompetitionRegistrationOpen(competition.status, competition.season.status, competition.registrationStartAt, competition.registrationEndAt);
  const clubRegistrationOpen = canAddClub &&
    competition.season.status !== SeasonStatus.COMPLETED &&
    competition.season.status !== SeasonStatus.CANCELLED &&
    isAssignableAgeCategory(competition.ageCategory);
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <Link className="text-sm font-semibold text-emerald-800 hover:underline" href="/admin/competitions">← Kembali ke kompetisi</Link>
          <p className="mt-4 text-[10px] font-bold tracking-[0.18em] text-emerald-800">DETAIL KOMPETISI</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{competition.name}</h2>
          <p className="mt-2 text-sm text-slate-500">{competition.season.name} · {competition.ageCategory.name} ({competition.ageCategory.minAge}–{competition.ageCategory.maxAge} tahun)</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50" href={`/admin/matches?competitionId=${id}`}>Jadwal pertandingan</Link>
          <Link className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50" href={`/standings/${id}`}>Klasemen</Link>
          <Link className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50" href={`/stats/${id}`}>Top skor</Link>
          <Link className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50" href={`/admin/competitions/${id}/edit`}>Edit kompetisi</Link>
        </div>
      </div>
      {query.created === "1" && <Feedback>Kompetisi berhasil dibuat.</Feedback>}
      {query.updated === "1" && <Feedback>Perubahan kompetisi berhasil disimpan.</Feedback>}
      <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 xl:grid-cols-4 sm:p-6">
        <Summary label="Status" value={competitionLabels[competition.status]} />
        <Summary label="Musim" value={`${competition.season.name} (${competition.season.year})`} />
        <Summary label="Sistem pertandingan" value="Kandang dan tandang (double round robin)" />
        <Summary label="Periode pendaftaran" value={registrationRange} />
        {competition.description && <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700 sm:col-span-2 xl:col-span-4">{competition.description}</p>}
        {!competition.ageCategory.isActive && <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900 sm:col-span-2 xl:col-span-4">Kategori ini sudah nonaktif. Relasi historis tetap dipertahankan, tetapi pendaftaran atau aktivasi kompetisi baru tidak diizinkan.</p>}
        <div className="sm:col-span-2 xl:col-span-4"><CompetitionActions hasRelations={participantCount > 0} id={id} status={competition.status} /></div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end"><div><h3 className="text-lg font-semibold text-slate-900">Klub peserta</h3><p className="mt-1 text-sm text-slate-500">{approvedClubCount} klub disetujui · {competition.clubs.length} pendaftaran tercatat</p></div></div>
        <div className="mt-4"><AddClubForm clubs={clubOptions} competitionId={id} open={clubRegistrationOpen} /></div>
        {competition.clubs.length === 0 ? <p className="mt-5 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">Belum ada klub yang mendaftar pada kompetisi ini.</p> : (
          <div className="mt-5 space-y-3">{competition.clubs.map((entry) => {
            const activeClubPlayers = entry.club._count.players;
            const belowMinimum = activeClubPlayers < MIN_CLUB_ACTIVE_PLAYERS;
            return (
              <article className="grid gap-3 rounded-xl border border-slate-100 p-4 md:grid-cols-[minmax(0,1fr)_minmax(12rem,auto)] md:items-center" key={entry.id}>
                <div className="min-w-0">
                  <Link className="font-semibold text-slate-900 hover:text-emerald-800" href={`/admin/clubs/${entry.club.id}`}>{entry.club.name}</Link>
                  <p className="mt-1 text-xs text-slate-500">
                    {entry.club.city ?? "Lokasi tidak tersedia"} · didaftarkan {formatDate(entry.registeredAt)} · {activeClubPlayers} pemain aktif di klub · {entry._count.players} pemain kompetisi
                    {entry._count.homeMatches + entry._count.awayMatches ? ` · ${entry._count.homeMatches + entry._count.awayMatches} pertandingan` : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${entry.status === RegistrationStatus.APPROVED ? "bg-emerald-50 text-emerald-800" : entry.status === RegistrationStatus.REJECTED ? "bg-rose-50 text-rose-700" : entry.status === RegistrationStatus.WITHDRAWN ? "bg-slate-100 text-slate-600" : "bg-amber-50 text-amber-800"}`}>
                      {registrationLabels[entry.status]}
                    </span>
                    {belowMinimum && (
                      <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">
                        Peringatan: pemain aktif klub ({activeClubPlayers}) di bawah batas minimal {MIN_CLUB_ACTIVE_PLAYERS}
                      </span>
                    )}
                  </div>
                  {entry.rejectionReason && <p className="mt-2 max-w-xl text-xs leading-5 text-rose-700">Alasan penolakan: {entry.rejectionReason}</p>}
                </div>
                <CompetitionClubStatus id={entry.id} status={entry.status} />
              </article>
            );
          })}</div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div><h3 className="text-lg font-semibold text-slate-900">Registrasi pemain</h3><p className="mt-1 text-sm text-slate-500">Umur dicatat sebagai snapshot saat pendaftaran. Pemain yang telah masuk kategori lain di musim ini tidak ditampilkan.</p></div>
        <div className="mt-4"><AddPlayerForm competitionId={id} open={eligible.open} players={eligible.players} /></div>
        {competition.players.length === 0 ? <p className="mt-5 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">Belum ada pemain terdaftar pada kompetisi ini.</p> : (
          <div className="mt-5 overflow-hidden rounded-xl border border-slate-100"><div className="divide-y divide-slate-100">{competition.players.map((player) => {
            const eligibility = getPlayerRegistrationMissingData(player.playerProfile, player.playerProfile.documents);
            return (
              <article className="grid gap-3 px-4 py-4 md:grid-cols-[minmax(0,1fr)_auto]" key={player.id}>
                <div>
                  <p className="font-medium text-slate-900">{player.playerProfile.fullName}</p>
                  <p className="mt-1 text-xs text-slate-500">{player.competitionClub.club.name}{player.jerseyNumber ? ` · #${player.jerseyNumber}` : ""}{player.playerProfile.position ? ` · ${player.playerProfile.position}` : ""}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800">{player.ageAtRegistration} tahun saat daftar</span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${eligibility.eligible ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>
                      {eligibility.eligible ? "Biodata & dokumen lengkap" : `Belum lengkap: ${eligibility.missing.join(", ")}`}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {playerStatusLabel(player.status)}
                    </span>
                  </div>
                  {player.rejectionReason && <p className="mt-2 text-xs leading-5 text-rose-700">Alasan: {player.rejectionReason}</p>}
                </div>
                <CompetitionPlayerStatusControl id={player.id} status={player.status} />
              </article>
            );
          })}</div></div>
        )}
      </section>
      <section className="grid gap-4 sm:grid-cols-3">
        <Summary label="Pertandingan tersimpan" value={String(competition._count.matches)} />
        <Summary label="Baris klasemen" value={String(competition._count.standings)} />
        <Summary label="Penyesuaian klasemen" value={String(competition._count.adjustments)} />
      </section>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-sm font-semibold text-slate-900">{value}</p></div>;
}
function Feedback({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{children}</p>;
}
function playerStatusLabel(status: CompetitionPlayerStatus) {
  return status === CompetitionPlayerStatus.PENDING ? "Menunggu" :
    status === CompetitionPlayerStatus.APPROVED ? "Disetujui" :
      status === CompetitionPlayerStatus.REJECTED ? "Ditolak" :
        status === CompetitionPlayerStatus.ACTIVE ? "Aktif" :
          status === CompetitionPlayerStatus.SUSPENDED ? "Ditangguhkan" : "Ditarik";
}
function formatDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}
function formatPeriod(start: Date | null, end: Date | null) {
  const format = (date: Date) => new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" }).format(date);
  if (!start && !end) return "Tanpa batas tanggal";
  return `${start ? format(start) : "Tidak ditentukan"} – ${end ? format(end) : "Tidak ditentukan"}`;
}
function DetailLoading() {
  return <div aria-label="Memuat detail kompetisi" className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" role="status" />;
}
