"use client";

import ConfirmActionButton from "@/components/admin/confirm-action-button";
import StatusChangeControl from "@/components/admin/status-change-control";
import { deleteCompetitionAction, setCompetitionStatusAction } from "../actions";
import { CompetitionStatus } from "@/generated/prisma/enums";

export default function CompetitionActions({ id, status, hasRelations }: { id: string; status: CompetitionStatus; hasRelations: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusChangeControl
        action={setCompetitionStatusAction.bind(null, id)}
        description={(next) => next === CompetitionStatus.CANCELLED
          ? "Batalkan kompetisi? Semua peserta, registrasi, dan riwayat pertandingan tetap dipertahankan."
          : next === CompetitionStatus.COMPLETED
            ? "Tandai kompetisi selesai? Riwayat peserta dan pertandingan tidak akan dihapus."
            : "Ubah status kompetisi? Pendaftaran hanya tersedia selama status Pendaftaran dan periode tanggal yang ditentukan."}
        options={[
          { value: CompetitionStatus.DRAFT, label: "Draf" },
          { value: CompetitionStatus.REGISTRATION, label: "Pendaftaran" },
          { value: CompetitionStatus.ACTIVE, label: "Aktif" },
          { value: CompetitionStatus.COMPLETED, label: "Selesai" },
          { value: CompetitionStatus.CANCELLED, label: "Dibatalkan" },
        ]}
        title="Ubah status kompetisi"
        value={status}
      />
      {!hasRelations && <ConfirmActionButton action={deleteCompetitionAction.bind(null, id)} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50" confirmation="Hapus kompetisi yang belum memiliki peserta, klub, pertandingan, atau klasemen? Tindakan ini tidak dapat dibatalkan." removedHref="/admin/competitions" removedLabel="Kembali ke kompetisi">Hapus</ConfirmActionButton>}
    </div>
  );
}
