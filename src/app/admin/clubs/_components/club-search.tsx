const MAX_SEARCH_LENGTH = 100;

export default function ClubSearch({ query, status }: { query: string; status: "active" | "inactive" | "all" }) {
  return (
    <form action="/admin/clubs" className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row" method="get" role="search">
      <label className="sr-only" htmlFor="club-search">
        Cari klub berdasarkan nama atau kota
      </label>
      <div className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
        <svg aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-4-4" />
        </svg>
        <input
          autoComplete="off"
          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:ring-4 focus:ring-emerald-700/10"
          defaultValue={query}
          id="club-search"
          maxLength={MAX_SEARCH_LENGTH}
          name="q"
          placeholder="Nama klub atau kota"
          type="search"
        />
      </div>
      <label className="sr-only" htmlFor="club-status">Filter status klub</label>
      <select className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700" defaultValue={status} id="club-status" name="status"><option value="all">Semua status</option><option value="active">Aktif</option><option value="inactive">Nonaktif</option></select>
      <button
        className="h-11 shrink-0 rounded-xl bg-[#123d2e] px-4 text-sm font-semibold text-white transition hover:bg-[#0d3326] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
        type="submit"
      >
        Cari
      </button>
    </form>
  );
}
