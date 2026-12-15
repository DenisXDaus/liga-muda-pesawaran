"use client";

import ConfirmActionButton from "@/components/admin/confirm-action-button";
import StatusChangeControl from "@/components/admin/status-change-control";
import { deleteSeasonAction, setSeasonStatusAction } from "../actions";
import { SeasonStatus } from "@/generated/prisma/enums";

export default function SeasonActions({ id, status, hasRelations }: { id: string; status: SeasonStatus; hasRelations: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusChangeControl
        action={setSeasonStatusAction.bind(null, id)}
        description={(next) => next === SeasonStatus.COMPLETED
          ? "Tandai musim selesai? Riwayat dan kompetisi tetap tersimpan; pendaftaran pemain di musim ini akan tertutup."
          : next === SeasonStatus.CANCELLED
            ? "Batalkan musim? Data dan riwayat tetap tersimpan, tetapi pendaftaran kompetisi/pemain akan tertutup."
            : "Ubah status musim ini?"}
        options={[
          { value: SeasonStatus.PLANNED, label: "Direncanakan" },
          { value: SeasonStatus.ACTIVE, label: "Aktif" },
          { value: SeasonStatus.COMPLETED, label: "Selesai" },
          { value: SeasonStatus.CANCELLED, label: "Dibatalkan" },
        ]}
        title="Ubah status musim"
        value={status}
      />
      {!hasRelations && <ConfirmActionButton action={deleteSeasonAction.bind(null, id)} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50" confirmation="Hapus musim yang belum memiliki kompetisi atau registrasi? Tindakan ini tidak dapat dibatalkan." removedHref="/admin/seasons" removedLabel="Kembali ke musim">Hapus</ConfirmActionButton>}
    </div>
  );
}
