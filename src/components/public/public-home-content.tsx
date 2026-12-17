import Link from "next/link";
import type { getPublicHomeData } from "@/lib/dal/public-home";

type PublicHomeData = Awaited<ReturnType<typeof getPublicHomeData>>;

export default function PublicHomeContent({ data }: { data: PublicHomeData }) {
  return (
    <main>
      <section className="relative isolate overflow-hidden bg-[#08172c] text-white" id="beranda">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:linear-gradient(rgba(255,255,255,.16)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.16)_1px,transparent_1px)] [background-size:72px_72px] [mask-image:linear-gradient(to_bottom,black,transparent_82%)]" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-64 top-[-20rem] size-[44rem] rounded-full border border-sky-300/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-32 top-[-12rem] size-[32rem] rounded-full border border-sky-300/10" />

        <div className="relative mx-auto grid max-w-[1320px] items-center gap-8 px-4 pb-12 pt-12 sm:px-6 sm:pb-16 sm:pt-16 lg:grid-cols-[1.02fr_0.98fr] lg:gap-6 lg:px-8 lg:pb-20 lg:pt-20">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-sky-200/20 bg-sky-300/10 px-3.5 py-2 text-[10px] font-bold tracking-[0.18em] text-sky-200 sm:text-xs">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-sky-300" />
              SEPAKBOLA USIA MUDA · PESAWARAN
            </p>
            <h1 className="mt-6 text-[2.65rem] font-semibold leading-[1.08] tracking-[-0.045em] sm:text-5xl lg:text-[4.3rem]">
              Lapangan hari ini.
              <span className="mt-1 block text-sky-300">Kebanggaan esok hari.</span>
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-slate-300 sm:text-base sm:leading-8">
              Rumah bagi kompetisi sepak bola usia muda di Pesawaran. Ikuti perkembangan kompetisi, klub, jadwal, dan hasil resmi dalam satu tempat.
            </p>
            <div className="mt-7 flex flex-col gap-3 min-[420px]:flex-row">
              <a className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-sky-400 px-5 text-sm font-bold text-[#07172c] transition hover:bg-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#08172c]" href="#kompetisi">
                Lihat Kompetisi <ArrowIcon />
              </a>
              <Link className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.04] px-5 text-sm font-semibold text-white transition hover:border-white/40 hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300" href="/login">
                Login Portal <LoginIcon />
              </Link>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-5 text-xs text-slate-400">
              <span className="inline-flex items-center gap-2"><ShieldIcon /> Informasi kompetisi terpusat</span>
              <span className="inline-flex items-center gap-2"><CheckIcon /> Hasil resmi setelah persetujuan</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[620px] lg:max-w-none">
            <FootballIllustration />
            <div className="absolute bottom-4 left-2 rounded-2xl border border-white/15 bg-[#0c2039]/90 p-3.5 shadow-xl backdrop-blur sm:bottom-8 sm:left-0 sm:p-4">
              <p className="text-[9px] font-bold tracking-[0.18em] text-sky-200">LIGA MUDA</p>
              <p className="mt-1 text-xs font-semibold text-white sm:text-sm">Bermain. Bertumbuh. Berprestasi.</p>
            </div>
            <div className="absolute right-0 top-5 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-slate-200 backdrop-blur sm:right-4 sm:top-8 sm:px-4 sm:py-2 sm:text-xs">
              PESAWARAN · LAMPUNG
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Ringkasan liga" className="relative z-10 mx-auto -mt-1 max-w-[1320px] px-4 pb-9 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_16px_50px_rgba(15,35,65,0.08)] sm:grid-cols-4">
          <Stat label="Kompetisi aktif" value={data.stats.activeCompetitions} icon="trophy" />
          <Stat label="Klub terdaftar" value={data.stats.clubs} icon="club" />
          <Stat label="Jadwal & hasil" value={data.stats.matches} icon="calendar" />
          <Stat label="Kategori usia" value={data.stats.ageCategories} icon="age" />
        </div>
        <p className="mt-2 text-right text-[10px] text-slate-500">Ringkasan berdasarkan data yang tersedia di sistem.</p>
      </section>

      {data.liveMatches.length > 0 && (
        <section className="bg-rose-50/70 py-10 sm:py-12" id="live">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-[10px] font-bold tracking-[0.16em] text-white">
                  <span className="size-1.5 animate-pulse rounded-full bg-white" />
                  LIVE SEKARANG
                </span>
                <h2 className="text-lg font-semibold text-[#10223c] sm:text-xl">Pertandingan sedang berlangsung</h2>
              </div>
              <Link className="text-xs font-semibold text-rose-700 hover:underline" href="/matches">
                Lihat semua pertandingan →
              </Link>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {data.liveMatches.map((match) => (
                <Link
                  className="block rounded-2xl border border-rose-200 bg-white p-5 shadow-sm transition hover:border-rose-300 hover:shadow-md"
                  href={`/matches/${match.id}`}
                  key={match.id}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500">
                    <span>{match.competition.name} · {match.competition.ageCategory.name}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                      <span className="size-1.5 animate-pulse rounded-full bg-rose-600" />
                      {match.status === "HALFTIME" ? "HT" : "LIVE"}
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ClubLogo logoUrl={match.homeEntry.club.logoUrl} name={match.homeEntry.club.name} size="sm" />
                      <span className="truncate text-sm font-semibold text-[#10223c]">{match.homeEntry.club.name}</span>
                    </div>
                    <span className="rounded-xl bg-[#08172c] px-3.5 py-2 text-base font-black tabular-nums text-white">
                      {match.homeScore ?? 0} : {match.awayScore ?? 0}
                    </span>
                    <div className="flex min-w-0 items-center justify-end gap-2.5">
                      <span className="truncate text-right text-sm font-semibold text-[#10223c]">{match.awayEntry.club.name}</span>
                      <ClubLogo logoUrl={match.awayEntry.club.logoUrl} name={match.awayEntry.club.name} size="sm" />
                    </div>
                  </div>
                  {match.venue && <p className="mt-3 text-[11px] text-slate-500">{match.venue}</p>}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="bg-white py-14 sm:py-18 lg:py-20" id="kategori">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="KELOMPOK UMUR" title="Kategori usia" description="Kategori aktif dengan rentang umur yang telah ditetapkan Admin." />
          {data.ageCategories.length ? (
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {data.ageCategories.map((category) => (
                <li className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" key={category.id}>
                  <span className="inline-flex rounded-lg bg-[#edf6ff] px-3 py-1.5 text-xs font-bold tracking-wide text-[#1672bd]">{category.code}</span>
                  <h3 className="mt-4 break-words text-base font-semibold text-[#10223c]">{category.name}</h3>
                  <p className="mt-2 text-sm text-slate-600">{category.minAge}–{category.maxAge} tahun</p>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon="age" title="Kategori usia belum tersedia" message="Kategori aktif dengan rentang umur valid akan ditampilkan di sini." />}
        </div>
      </section>

      <section className="bg-[#f4f7fb] py-14 sm:py-18 lg:py-20" id="kompetisi">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="PANGGUNG KOMPETISI" title="Kompetisi yang berjalan" description="Informasi musim dan kategori yang tersedia untuk diikuti." />
          {data.competitions.length ? (
            <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {data.competitions.map((competition) => (
                <article className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-lg" key={competition.id}>
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#e8f3ff] text-[#1672bd]"><TrophyIcon /></span>
                    <CompetitionBadge status={competition.status} />
                  </div>
                  <h3 className="mt-5 break-words text-base font-semibold leading-6 text-[#10223c]">{competition.name}</h3>
                  <p className="mt-2 text-sm text-slate-600">{competition.ageCategory.name}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-4 text-xs text-slate-500">
                    <span>Musim {competition.season.name}</span><span aria-hidden="true">·</span><span>{competition.approvedClubCount} klub disetujui</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-[#1672bd]">
                    <Link className="hover:underline" href={`/standings/${competition.id}`}>Klasemen</Link>
                    <Link className="hover:underline" href={`/stats/${competition.id}`}>Top Skor</Link>
                  </div>
                </article>
              ))}
            </div>
          ) : <EmptyState icon="trophy" title="Kompetisi belum tersedia" message="Informasi kompetisi akan ditampilkan di sini setelah tersedia di sistem." />}
        </div>
      </section>

      <section className="bg-white py-14 sm:py-18 lg:py-20" id="klasemen">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading eyebrow="PERSAINGAN DI LAPANGAN" title="Klasemen sementara" description="Poin dihitung dari pertandingan yang telah disetujui Admin." />
            {data.standings && (
              <div className="max-w-xs text-sm font-medium text-slate-500 sm:text-right">
                <p>{data.standings.competitionName}<span className="block text-xs">{data.standings.ageCategoryName} · {data.standings.seasonName}</span></p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold text-[#1672bd] sm:justify-end">
                  <Link className="hover:underline" href={`/standings/${data.standings.competitionId}`}>Klasemen penuh</Link>
                  <Link className="hover:underline" href={`/stats/${data.standings.competitionId}`}>Top skor</Link>
                </div>
              </div>
            )}
          </div>
          {data.standings?.rows.length ? <StandingsTable rows={data.standings.rows} /> : <EmptyState icon="chart" title="Klasemen belum tersedia" message="Klasemen akan muncul setelah ada kompetisi aktif dan hasil pertandingan yang disetujui." />}

          {data.topScorers && (
            <div className="mt-10 rounded-2xl border border-slate-200 bg-[#f8fbff] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold tracking-[0.16em] text-[#1672bd]">STATISTIK RESMI</p>
                  <h3 className="mt-1 text-lg font-semibold text-[#10223c]">Top Skor · {data.topScorers.competitionName}</h3>
                </div>
                <Link className="text-xs font-semibold text-[#1672bd] hover:underline" href={`/stats/${data.topScorers.competitionId}`}>
                  Lihat statistik lengkap →
                </Link>
              </div>
              {data.topScorers.rows.length > 0 ? (
                <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {data.topScorers.rows.map((scorer, idx) => (
                    <li className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm" key={scorer.playerId}>
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#edf6ff] text-xs font-bold text-[#145b98]">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#10223c]">{scorer.name}</p>
                        <p className="truncate text-[11px] text-slate-500">{scorer.clubName}</p>
                      </div>
                      <span className="shrink-0 rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-800">
                        {scorer.goals} gol
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-4 rounded-xl bg-white px-4 py-4 text-center text-xs text-slate-500">
                  Belum ada pencetak gol dari pertandingan yang disetujui Admin.
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="bg-[#f4f7fb] py-14 sm:py-18 lg:py-20" id="jadwal">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading eyebrow="IKUTI PERKEMBANGAN" title="Jadwal & hasil" description="Jadwal mendatang dan hasil yang telah disahkan oleh Admin." />
            <Link className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-[#145b98] transition hover:border-sky-300" href="/matches">
              Lihat semua jadwal <ArrowIcon />
            </Link>
          </div>
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <MatchList title="Pertandingan mendatang" subtitle="Jadwal resmi berikutnya" matches={data.upcomingMatches.map((match) => ({ ...match, kind: "upcoming" as const }))} />
            <ResultList matches={data.recentResults} />
          </div>
        </div>
      </section>

      <section className="bg-white py-14 sm:py-18 lg:py-20" id="klub">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="KELUARGA LIGA" title="Klub peserta" description="Klub aktif yang menjadi bagian dari Liga Muda Pesawaran." />
          {data.clubs.length ? <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{data.clubs.map((club) => <li className="flex min-w-0 items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" key={club.id}><ClubLogo logoUrl={club.logoUrl} name={club.name} /><span className="min-w-0"><span className="block truncate text-sm font-semibold text-[#10223c]">{club.name}</span><span className="mt-1 block truncate text-xs text-slate-500">{club.city || "Pesawaran"}</span></span><span aria-hidden="true" className="ml-auto text-sky-600"><ArrowIcon /></span></li>)}</ul> : <EmptyState icon="club" title="Klub belum tersedia" message="Daftar klub aktif akan ditampilkan di sini setelah terdaftar." />}
        </div>
      </section>

      <section className="bg-[#f4f7fb] py-14 sm:py-18 lg:py-20" id="berita">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="KABAR LIGA" title="Berita terbaru" description="Informasi yang telah diterbitkan untuk komunitas liga." />
          {data.news.length ? <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{data.news.map((item) => <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" key={item.id}><p className="text-[10px] font-bold tracking-[0.16em] text-[#1672bd]">BERITA LIGA</p><h3 className="mt-3 break-words text-base font-semibold leading-6 text-[#10223c]">{item.title}</h3><p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">{item.excerpt}</p><time className="mt-4 block text-xs text-slate-500" dateTime={item.publishedAt?.toISOString()}>{item.publishedAt ? formatDate(item.publishedAt) : ""}</time></article>)}</div> : <EmptyState icon="news" title="Belum ada berita terbaru" message="Kabar liga akan muncul di sini setelah diterbitkan." />}
        </div>
      </section>
    </main>
  );
}

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="max-w-2xl"><p className="text-[10px] font-bold tracking-[0.19em] text-[#1672bd] sm:text-xs">{eyebrow}</p><h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#10223c] sm:text-3xl">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">{description}</p></div>;
}

function Stat({ label, value, icon }: { label: string; value: number; icon: "trophy" | "club" | "calendar" | "age" }) {
  return <div className="flex min-w-0 items-center gap-3 border-b border-slate-100 p-4 last:border-b-0 sm:border-b-0 sm:border-r sm:p-5 lg:p-6 [&:nth-child(2)]:border-r-0 sm:[&:nth-child(2)]:border-r lg:[&:last-child]:border-r-0">
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#edf6ff] text-[#1672bd] sm:size-11"><StatIcon name={icon} /></span>
    <span className="min-w-0"><span className="block text-xl font-bold tracking-tight text-[#10223c] sm:text-2xl">{new Intl.NumberFormat("id-ID").format(value)}</span><span className="mt-0.5 block text-[10px] leading-4 text-slate-500 sm:text-xs">{label}</span></span>
  </div>;
}

function CompetitionBadge({ status }: { status: string }) {
  const appearance = status === "ACTIVE" ? "bg-emerald-50 text-emerald-800" : status === "REGISTRATION" ? "bg-sky-50 text-sky-800" : "bg-slate-100 text-slate-600";
  const label = status === "ACTIVE" ? "Berlangsung" : status === "REGISTRATION" ? "Pendaftaran" : "Selesai";
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${appearance}`}>{label}</span>;
}

function StandingsTable({ rows }: { rows: NonNullable<PublicHomeData["standings"]>["rows"] }) {
  return <div className="mt-7">
    <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-[#f6f9fc] text-xs font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-4">Pos</th><th className="px-5 py-4">Klub</th><th className="px-3 py-4 text-center">Main</th><th className="px-3 py-4 text-center">M</th><th className="px-3 py-4 text-center">S</th><th className="px-3 py-4 text-center">K</th><th className="px-3 py-4 text-center">GM</th><th className="px-3 py-4 text-center">GK</th><th className="px-3 py-4 text-center">SG</th><th className="px-5 py-4 text-right">Poin</th></tr></thead>
        <tbody className="divide-y divide-slate-100">{rows.map((row) => <tr className="text-slate-700" key={row.id}><td className="px-5 py-4 font-semibold text-slate-500">{String(row.position).padStart(2, "0")}</td><td className="px-5 py-4 font-semibold text-[#10223c]"><div className="flex items-center gap-3"><ClubLogo logoUrl={row.logoUrl} name={row.clubName} size="sm" /><span>{row.clubName}</span></div></td><td className="px-3 py-4 text-center">{row.played}</td><td className="px-3 py-4 text-center">{row.won}</td><td className="px-3 py-4 text-center">{row.drawn}</td><td className="px-3 py-4 text-center">{row.lost}</td><td className="px-3 py-4 text-center">{row.goalsFor}</td><td className="px-3 py-4 text-center">{row.goalsAgainst}</td><td className="px-3 py-4 text-center">{row.goalDifference}</td><td className="px-5 py-4 text-right font-bold text-[#145b98]">{row.points}</td></tr>)}</tbody>
      </table>
      <p className="border-t border-slate-100 px-5 py-3 text-[10px] text-slate-500">Main: bermain · M: menang · S: seri · K: kalah · GM: gol memasukkan · GK: gol kemasukan · SG: selisih gol · Poin: total poin resmi</p>
    </div>
    <ol className="space-y-3 md:hidden">{rows.map((row) => <li className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" key={row.id}><div className="flex items-center gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#edf6ff] text-xs font-bold text-[#145b98]">{String(row.position).padStart(2, "0")}</span><span className="min-w-0 flex-1 truncate text-sm font-semibold text-[#10223c]">{row.clubName}</span><span className="text-sm font-bold text-[#145b98]">{row.points} Poin</span></div><div className="mt-3 grid grid-cols-5 gap-2 border-t border-slate-100 pt-3 text-center">{[["Main",row.played],["M",row.won],["S",row.drawn],["K",row.lost],["SG",row.goalDifference]].map(([label,count])=><div key={label}><p className="text-[10px] text-slate-500">{label}</p><p className="mt-1 text-xs font-semibold text-slate-800">{count}</p></div>)}</div></li>)}</ol>
  </div>;
}

type UpcomingMatch = PublicHomeData["upcomingMatches"][number];
function MatchList({ title, subtitle, matches }: { title: string; subtitle: string; matches: Array<UpcomingMatch & { kind: "upcoming" }> }) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-start justify-between gap-3"><div><h3 className="text-base font-semibold text-[#10223c]">{title}</h3><p className="mt-1 text-xs text-slate-500">{subtitle}</p></div><span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#edf6ff] text-[#1672bd]"><CalendarIcon /></span></div>
    {matches.length ? <ul className="mt-4 divide-y divide-slate-100">{matches.map((match) => <li className="py-4 first:pt-1 last:pb-1" key={match.id}><Link className="block rounded-xl transition hover:bg-slate-50/70" href={`/matches/${match.id}`}><div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10px] font-medium text-slate-500"><span>{match.competition.name} · {match.competition.ageCategory.name}</span><time dateTime={match.kickoffAt.toISOString()}>{formatDateTime(match.kickoffAt)}</time></div><div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm"><span className="truncate font-semibold text-[#10223c]">{match.homeEntry.club.name}</span><span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-bold tracking-wide text-slate-500">VS</span><span className="truncate text-right font-semibold text-[#10223c]">{match.awayEntry.club.name}</span></div>{match.venue && <p className="mt-2 truncate text-[10px] text-slate-500">{match.venue}</p>}</Link></li>)}</ul> : <EmptyInline message="Belum ada jadwal pertandingan mendatang." />}
  </section>;
}

function ResultList({ matches }: { matches: PublicHomeData["recentResults"] }) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-start justify-between gap-3"><div><h3 className="text-base font-semibold text-[#10223c]">Hasil pertandingan</h3><p className="mt-1 text-xs text-slate-500">Hasil yang sudah disetujui Admin</p></div><span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><CheckIcon /></span></div>
    {matches.length ? <ul className="mt-4 divide-y divide-slate-100">{matches.map((match) => <li className="py-4 first:pt-1 last:pb-1" key={match.id}><Link className="block rounded-xl transition hover:bg-slate-50/70" href={`/matches/${match.id}`}><div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10px] font-medium text-slate-500"><span>{match.competition.name} · {match.competition.ageCategory.name}</span><time dateTime={match.kickoffAt.toISOString()}>{formatDate(match.kickoffAt)}</time></div><div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm"><span className="truncate font-semibold text-[#10223c]">{match.homeEntry.club.name}</span><span className="rounded-lg bg-[#eaf3fc] px-3 py-1.5 text-sm font-black tabular-nums text-[#145b98]">{match.homeScore} : {match.awayScore}</span><span className="truncate text-right font-semibold text-[#10223c]">{match.awayEntry.club.name}</span></div><p className="mt-2 text-right text-[9px] font-bold tracking-[0.14em] text-emerald-700">RESMI</p></Link></li>)}</ul> : <EmptyInline message="Belum ada hasil pertandingan yang disetujui." />}
  </section>;
}

function EmptyState({ icon, title, message }: { icon: "trophy" | "chart" | "club" | "news" | "age"; title: string; message: string }) {
  return <div className="mt-8 flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center sm:py-12"><span className="flex size-12 items-center justify-center rounded-xl bg-[#edf6ff] text-[#1672bd]"><EmptyIcon name={icon} /></span><h3 className="mt-4 text-sm font-semibold text-[#10223c]">{title}</h3><p className="mt-1 max-w-md text-xs leading-5 text-slate-500">{message}</p></div>;
}

function EmptyInline({ message }: { message: string }) { return <p className="mt-5 rounded-xl bg-[#f6f9fc] px-4 py-5 text-center text-xs leading-5 text-slate-500">{message}</p>; }

function FootballIllustration() {
  return <svg aria-label="Ilustrasi bola dan lapangan sepak bola" className="w-full overflow-visible" fill="none" role="img" viewBox="0 0 640 500"><defs><linearGradient id="pitch" x1="100" x2="544" y1="95" y2="411" gradientUnits="userSpaceOnUse"><stop stopColor="#1174b9" /><stop offset="1" stopColor="#0b3159" /></linearGradient><radialGradient id="ball" cx="0" cy="0" r="1" gradientTransform="matrix(110 115 -115 110 355 180)" gradientUnits="userSpaceOnUse"><stop stopColor="white" /><stop offset="1" stopColor="#d8e4ed" /></radialGradient><filter id="shadow" width="1.5" height="1.5" x="-.25" y="-.2"><feGaussianBlur in="SourceAlpha" stdDeviation="16" /><feOffset dy="16" /><feComponentTransfer><feFuncA slope=".22" type="linear" /></feComponentTransfer><feMerge><feMergeNode /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs><ellipse cx="330" cy="420" fill="#010b1a" opacity=".45" rx="210" ry="26" /><path d="m113 108 365-37 73 306-393 37-45-306Z" fill="url(#pitch)" stroke="#75c8f7" strokeOpacity=".5" strokeWidth="2" /><path d="m158 128 286-28 52 250-307 28-31-250Z" stroke="#9cddff" strokeOpacity=".6" strokeWidth="2" /><path d="m300 114 37 260m-159-132 331-30" stroke="#9cddff" strokeOpacity=".55" strokeWidth="2" /><ellipse cx="338" cy="245" rx="57" ry="51" stroke="#9cddff" strokeOpacity=".5" strokeWidth="2" transform="rotate(-5 338 245)" /><path d="m151 160 66-7 12 64-68 7m310-93 67-7 15 64-69 7M188 337l74-7 11 51-77 8m277-24 76-7 12 49-79 7" stroke="#9cddff" strokeOpacity=".45" strokeWidth="2" /><g filter="url(#shadow)" transform="rotate(12 373 211)"><circle cx="373" cy="211" r="100" fill="url(#ball)" /><path d="m373 170 27 19-10 32h-34l-10-32 27-19Z" fill="#10243e" /><path d="m373 119 26 8 7 27-23 16-27-19 4-24 13-8Zm-61 23 15-22 29-1 8 27-22 19-27-8-3-15Zm-28 57 17-22 29 8 7 29-21 19-26-12-6-22Zm23 65 1-28 26-16 24 18-4 30-29 11-18-15Zm62 34 17-20 28 5 10 25-16 20-30-4-9-26Zm64-24-2-28 21-19 26 9 7 28-20 18-32-8Zm36-65-14-23 11-27 29-3 14 23-11 28-29 2Zm-33-61 4-28 25-14 23 15-4 29-28 8-20-10Z" fill="#142b48" /><path d="m346 137 14 21m-63 31 32 11m-23 68 34-10m55 57-4-30m60-29-28-4m24-61-31 12m-3-71-13 26" stroke="#8093a8" strokeLinecap="round" strokeOpacity=".55" strokeWidth="3" /></g><circle cx="510" cy="104" r="5" fill="#57c5ff" /><circle cx="123" cy="324" r="4" fill="#9ce8ff" /><path d="m524 125 20 9m-424 70-18 11m348 199 18 13" stroke="#69caff" strokeLinecap="round" strokeOpacity=".6" strokeWidth="2" /><path d="M489 75h46m-23-23v46" stroke="#72d1ff" strokeLinecap="round" strokeOpacity=".65" strokeWidth="2" /></svg>;
}

function formatDate(value: Date) { return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" }).format(value); }
function formatDateTime(value: Date) { return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(value); }
function getInitials(name: string) { return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(); }

function ClubLogo({ logoUrl, name, size = "md" }: { logoUrl: string | null; name: string; size?: "sm" | "md" }) {
  let safeLogoUrl: string | null = null;
  try {
    const url = logoUrl ? new URL(logoUrl) : null;
    if (url && (url.protocol === "http:" || url.protocol === "https:")) safeLogoUrl = url.toString();
  } catch { /* Invalid legacy URLs fall back to initials. */ }
  const dimClass = size === "sm" ? "size-8 rounded-lg text-[10px]" : "size-12 rounded-xl text-sm";
  const px = size === "sm" ? 32 : 48;
  return <span aria-hidden="true" className={`flex shrink-0 items-center justify-center overflow-hidden bg-[#e9f4ff] font-black text-[#145b98] ${dimClass}`}>{safeLogoUrl ? <>
    {/* Legacy URLs and Cloudinary images are displayed without Next image optimization. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img alt="" className="h-full w-full bg-white object-contain p-1" height={px} loading="lazy" referrerPolicy="no-referrer" src={safeLogoUrl} width={px} />
  </> : getInitials(name)}</span>;
}

function StatIcon({ name }: { name: "trophy" | "club" | "calendar" | "age" }) { return name === "trophy" ? <TrophyIcon /> : name === "calendar" ? <CalendarIcon /> : name === "club" ? <ClubIcon /> : <AgeIcon />; }
function EmptyIcon({ name }: { name: "trophy" | "chart" | "club" | "news" | "age" }) { return name === "trophy" ? <TrophyIcon /> : name === "chart" ? <ChartIcon /> : name === "club" ? <ClubIcon /> : name === "age" ? <AgeIcon /> : <NewsIcon />; }
function TrophyIcon() { return <svg aria-hidden="true" className="size-5" fill="none" viewBox="0 0 24 24"><path d="M8 21h8m-4-4v4m-5-18h10v5a5 5 0 0 1-10 0V3Zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" /></svg>; }
function ClubIcon() { return <svg aria-hidden="true" className="size-5" fill="none" viewBox="0 0 24 24"><path d="M4 21h16M6 21V7l6-4 6 4v14M9 10h.01M15 10h.01M9 14h.01M15 14h.01M10 21v-4h4v4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" /></svg>; }
function CalendarIcon() { return <svg aria-hidden="true" className="size-5" fill="none" viewBox="0 0 24 24"><path d="M8 3v3m8-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" /><path d="M8 13h3v3H8z" fill="currentColor" /></svg>; }
function AgeIcon() { return <svg aria-hidden="true" className="size-5" fill="none" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="1.6" /><path d="M3.5 20v-1.5a5.5 5.5 0 0 1 11 0V20m2-13a3 3 0 0 1 0 5.8m1 2a4.7 4.7 0 0 1 3 4.4V20" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" /></svg>; }
function ChartIcon() { return <svg aria-hidden="true" className="size-5" fill="none" viewBox="0 0 24 24"><path d="M4 20V12m8 8V5m8 15v-9M2 20h20" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg>; }
function NewsIcon() { return <svg aria-hidden="true" className="size-5" fill="none" viewBox="0 0 24 24"><path d="M5 4h14a1 1 0 0 1 1 1v14H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 4h8m-8 4h8m-8 4h5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" /></svg>; }
function ArrowIcon() { return <svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 20 20"><path d="M4 10h11m-4-4 4 4-4 4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" /></svg>; }
function LoginIcon() { return <svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 20 20"><path d="M8 4H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3m3-9 4 4-4 4m4-4H8" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" /></svg>; }
function ShieldIcon() { return <svg aria-hidden="true" className="size-4 shrink-0" fill="none" viewBox="0 0 20 20"><path d="M10 2.5 16 5v4.4c0 3.5-2.4 6.4-6 8.1-3.6-1.7-6-4.6-6-8.1V5l6-2.5Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.4" /><path d="m7.5 9.8 1.7 1.7 3.4-3.7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.4" /></svg>; }
function CheckIcon() { return <svg aria-hidden="true" className="size-4 shrink-0" fill="none" viewBox="0 0 20 20"><path d="m4 10.5 4 4 8-9" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg>; }
