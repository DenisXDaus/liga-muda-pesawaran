export default function ClubsLoading() {
  return (
    <div className="space-y-6" role="status" aria-label="Memuat halaman klub">
      <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
      <div className="h-[27rem] animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}
