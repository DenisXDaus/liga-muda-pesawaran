import Link from "next/link";
import { getClubs } from "@/lib/dal/clubs";

export default async function ClubList({ query, status }: { query: string; status: "active" | "inactive" | "all" }) {
  const clubs = await getClubs(query, status);

  if (clubs.length === 0) {
    const hasSearch = query.length > 0;

    return (
      <div className="flex min-h-64 flex-col items-center justify-center px-5 py-10 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-800">
          <svg
            aria-hidden="true"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
            viewBox="0 0 24 24"
          >
            <path d="M3 21h18 M5 21V7l7-4 7 4v14 M9 9h.01 M15 9h.01 M9 13h.01 M15 13h.01 M10 21v-4h4v4" />
          </svg>
        </div>
        <h4 className="mt-4 text-sm font-semibold text-slate-800">
          {hasSearch ? "Klub tidak ditemukan" : "Belum ada klub"}
        </h4>
        <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">
          {hasSearch
            ? "Coba kata pencarian lain atau hapus pencarian untuk melihat seluruh daftar."
            : "Daftar klub akan tampil di sini setelah data klub tersedia."}
        </p>
        {hasSearch && (
          <Link
            className="mt-4 inline-flex h-9 items-center rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            href="/admin/clubs"
          >
            Hapus pencarian
          </Link>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3 px-1 pb-1">
        <p className="text-xs text-slate-500">
          {clubs.length} klub ditemukan
          {query ? ` untuk “${query}”` : ""}
        </p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-212.5 border-collapse text-left">
          <thead>
            <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-4 py-3.5">Nama klub</th>
              <th className="px-4 py-3.5">Kota</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5 text-center">Pemain</th>
              <th className="px-4 py-3.5 text-center">Penugasan pelatih</th>
              <th className="px-4 py-3.5 text-center">Entry kompetisi</th>
              <th className="px-4 py-3.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {clubs.map((club) => (
              <tr key={club.id} className="transition hover:bg-slate-50/70">
                <td className="px-4 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <ClubLogo logoUrl={club.logoUrl} name={club.name} />
                    <p className="truncate font-semibold text-slate-800">{club.name}</p>
                  </div>
                </td>
                <td className="px-4 py-4 text-sm text-slate-600">
                  {club.city?.trim() || "—"}
                </td>
                <td className="px-4 py-4">
                  <span
                    className={
                      club.isActive
                        ? "inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-700/10"
                        : "inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-500/10"
                    }
                  >
                    <span
                      className={
                        club.isActive
                          ? "h-1.5 w-1.5 rounded-full bg-emerald-600"
                          : "h-1.5 w-1.5 rounded-full bg-slate-400"
                      }
                    />
                    {club.isActive ? "Aktif" : "Nonaktif"}
                  </span>
                </td>
                <td className="px-4 py-4 text-center text-sm tabular-nums text-slate-700">
                  {formatCount(club._count.players)}
                </td>
                <td className="px-4 py-4 text-center text-sm tabular-nums text-slate-700">
                  {formatCount(club._count.assignments)}
                </td>
                <td className="px-4 py-4 text-center text-sm tabular-nums text-slate-700">
                  {formatCount(club._count.entries)}
                </td>
                <td className="px-4 py-4 text-right">
                  <div className="inline-flex items-center gap-2">
                    <Link
                      href={`/admin/clubs/${club.id}`}
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                    >
                      Detail
                    </Link>
                    <Link
                      href={`/admin/clubs/${club.id}/edit`}
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
                    >
                      Edit Klub
                    </Link>{" "}
                  </div>{" "}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-400">
        Jumlah relasi menunjukkan total data yang terhubung ke klub.
      </p>
    </>
  );
}

function formatCount(value: number) {
  return new Intl.NumberFormat("id-ID").format(value);
}

function ClubLogo({ logoUrl, name }: { logoUrl: string | null; name: string }) {
  const safeLogoUrl = getHttpUrl(logoUrl);
  return (
    <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-emerald-900">
      {safeLogoUrl ? (
        // External legacy URLs and Cloudinary images are intentionally displayed without Next image optimization.
        // eslint-disable-next-line @next/next/no-img-element
        <img alt={`Logo ${name}`} className="h-full w-full object-contain p-1" height={40} loading="lazy" referrerPolicy="no-referrer" src={safeLogoUrl} width={40} />
      ) : getInitials(name)}
    </span>
  );
}

function getHttpUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function getInitials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}
