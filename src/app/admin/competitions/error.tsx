"use client";

export default function CompetitionsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm" role="alert">
      <h2 className="text-lg font-semibold text-slate-900">Data kompetisi belum dapat dimuat</h2>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">Terjadi kendala saat mengambil data kompetisi. Coba muat ulang halaman; perubahan yang belum tersimpan tidak akan dikirim.</p>
      <button className="mt-5 rounded-xl bg-[#123d2e] px-4 py-3 text-sm font-semibold text-white" onClick={reset} type="button">Coba lagi</button>
    </section>
  );
}
