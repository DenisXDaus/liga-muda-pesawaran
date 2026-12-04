"use client";

export default function ClubsError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section
      aria-labelledby="clubs-error-heading"
      className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-5 py-10 text-center"
      role="alert"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
        <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24">
          <path d="M12 9v4 M12 17h.01 M10.3 3.9 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3l-7.5-13.1a2 2 0 0 0-3.4 0z" />
        </svg>
      </div>
      <h2 id="clubs-error-heading" className="mt-4 text-sm font-semibold text-slate-900">
        Daftar klub belum dapat dimuat
      </h2>
      <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">
        Terjadi kendala saat mengambil data. Silakan coba lagi.
      </p>
      <button
        className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#123d2e] px-3 text-xs font-semibold text-white transition hover:bg-[#0d3326] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
        onClick={reset}
        type="button"
      >
        Coba lagi
      </button>
    </section>
  );
}
