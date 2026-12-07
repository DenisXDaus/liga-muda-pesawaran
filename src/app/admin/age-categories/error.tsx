"use client";

export default function AgeCategoriesError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Kategori usia belum dapat dimuat</h2>
      <p className="mt-2 text-sm text-slate-600">Terjadi kendala saat memuat data. Coba muat ulang halaman.</p>
      <button className="mt-4 rounded-xl bg-[#123d2e] px-4 py-2.5 text-sm font-semibold text-white" onClick={retry} type="button">Coba lagi</button>
    </div>
  );
}
