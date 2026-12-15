"use client";

import StatusChangeControl from "@/components/admin/status-change-control";
import { CompetitionPlayerStatus } from "@/generated/prisma/enums";
import { setCompetitionPlayerStatusAction } from "../actions";

const options: { value: CompetitionPlayerStatus; label: string }[] = [
  { value: CompetitionPlayerStatus.PENDING, label: "Menunggu" },
  { value: CompetitionPlayerStatus.APPROVED, label: "Disetujui" },
  { value: CompetitionPlayerStatus.REJECTED, label: "Ditolak" },
  { value: CompetitionPlayerStatus.WITHDRAWN, label: "Ditarik" },
];

export default function CompetitionPlayerStatusControl({
  id,
  status,
}: {
  id: string;
  status: CompetitionPlayerStatus;
}) {
  return (
    <StatusChangeControl
      action={setCompetitionPlayerStatusAction.bind(null, id)}
      description={(next) => `Ubah status registrasi pemain menjadi ${options.find((item) => item.value === next)?.label.toLocaleLowerCase("id-ID") ?? "status baru"}. Riwayat registrasi tetap dipertahankan.`}
      options={options}
      reasonLabel="Alasan penolakan"
      reasonRequiredFor={[CompetitionPlayerStatus.REJECTED]}
      title="Verifikasi registrasi pemain"
      value={status}
    />
  );
}
