import { PlayerDocumentStatus } from "@/generated/prisma/enums";
import { calculatePlayerAge } from "@/lib/player-age";

export type CompetitionRegistrationDocument = {
  type: string;
  status: PlayerDocumentStatus;
  createdAt: Date;
};

export type CompetitionRegistrationPlayer = {
  fullName: string;
  photoUrl: string | null;
  birthDate: Date;
  position: string | null;
  jerseyNumber: number | null;
  school: string | null;
  address: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
};

export function getPlayerRegistrationMissingData(
  player: CompetitionRegistrationPlayer,
  documents: CompetitionRegistrationDocument[],
) {
  const missing: string[] = [];
  if (!player.fullName.trim()) missing.push("Nama lengkap");
  if (!player.photoUrl?.trim()) missing.push("Foto pemain");
  if (!player.birthDate || Number.isNaN(player.birthDate.getTime())) missing.push("Tanggal lahir");
  if (!player.position?.trim()) missing.push("Posisi");
  if (!Number.isSafeInteger(player.jerseyNumber) || (player.jerseyNumber ?? 0) <= 0) missing.push("Nomor punggung");
  if (!player.school?.trim()) missing.push("Sekolah");
  if (!player.address?.trim()) missing.push("Alamat");
  if (!player.guardianName?.trim()) missing.push("Nama wali");
  if (!player.guardianPhone?.trim()) missing.push("Nomor telepon wali");

  const latestByType = new Map<string, CompetitionRegistrationDocument>();
  for (const document of documents) {
    if (document.createdAt && (!latestByType.has(document.type) ||
      document.createdAt > (latestByType.get(document.type)?.createdAt ?? new Date(0)))) {
      latestByType.set(document.type, document);
    }
  }
  const qualifyingDocumentCount = [...latestByType.values()].filter((document) =>
    document.status === PlayerDocumentStatus.PENDING ||
    document.status === PlayerDocumentStatus.APPROVED,
  ).length;
  if (qualifyingDocumentCount < 1) missing.push("Dokumen PENDING atau APPROVED");

  return {
    eligible: missing.length === 0,
    missing,
    qualifyingDocumentCount,
  };
}

export function getRegistrationAge(birthDate: Date, now = new Date()) {
  return calculatePlayerAge(birthDate, now);
}
