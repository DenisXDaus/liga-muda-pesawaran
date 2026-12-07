import PlayerAvatar from "@/components/player/player-avatar";
import { formatPlayerBirthDate } from "@/lib/player-age";
import type { PlayerDocumentSummary } from "@/lib/player-document-summary";

type PlayerProfileDetailsProps = {
  fullName: string;
  photoUrl: string | null;
  birthDate: Date;
  age: number | null;
  position: string | null;
  jerseyNumber: number | null;
  school: string | null;
  nis: string | null;
  nisn: string | null;
  address: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  isActive: boolean;
  club: { name: string };
  user: { email: string; isActive: boolean } | null;
  documentSummary: PlayerDocumentSummary;
};

export default function PlayerProfileDetails({ player, showAccountEmail = false }: { player: PlayerProfileDetailsProps; showAccountEmail?: boolean }) {
  const { documentSummary } = player;
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:p-6">
        <PlayerAvatar name={player.fullName} photoUrl={player.photoUrl} shape="rounded" size="lg" />
        <div className="min-w-0">
          <p className="text-[10px] font-bold tracking-[0.16em] text-emerald-800">BIODATA PEMAIN</p>
          <h2 className="mt-1 break-words text-xl font-semibold text-slate-900">{player.fullName}</h2>
          <p className="mt-1 text-sm text-slate-500">{player.club.name}</p>
        </div>
      </div>

      <dl className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
        <Info label="Tanggal lahir" value={formatPlayerBirthDate(player.birthDate)} />
        <Info label="Umur" value={player.age === null ? "Belum dapat dihitung" : `${player.age} tahun`} />
        <Info label="Posisi" value={player.position || "Belum diisi"} />
        <Info label="Nomor punggung" value={player.jerseyNumber === null ? "Belum diisi" : `#${player.jerseyNumber}`} />
        <Info label="Sekolah" value={player.school || "Belum diisi"} />
        <Info label="Klub" value={player.club.name} />
        <Info label="Alamat" value={player.address || "Belum diisi"} />
        <Info label="Nama wali" value={player.guardianName || "Belum diisi"} />
        <Info label="Nomor telepon wali" value={player.guardianPhone || "Belum diisi"} />
        <Info label="NIS" value={player.nis || "Belum diisi"} />
        <Info label="NISN" value={player.nisn || "Belum diisi"} />
        <Info label="Status profil" value={player.isActive ? "Aktif" : "Diarsipkan"} />
        <Info label="Status akun" value={!player.user ? "Belum memiliki akun" : player.user.isActive ? "Aktif" : "Nonaktif"} />
        {showAccountEmail && player.user && <Info label="Email akun" value={player.user.email} />}
      </dl>

      <div className="border-t border-slate-100 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">Kelengkapan dokumen</h3>
            <p className="mt-1 text-xs text-slate-500">Berkas berstatus ditolak tidak dihitung sebagai dokumen tersedia.</p>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-bold tabular-nums text-emerald-900">
            {documentSummary.available}/{documentSummary.total} tersedia
          </span>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
          <span>{documentSummary.approved} disetujui</span>
          <span>{documentSummary.pending} menunggu</span>
          <span className={documentSummary.rejected ? "font-semibold text-rose-700" : ""}>{documentSummary.rejected} perlu diperbaiki</span>
        </div>
      </div>
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-slate-900">{value}</dd>
    </div>
  );
}
