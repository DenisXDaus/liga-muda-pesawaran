import { PlayerDocumentStatus, PlayerDocumentType } from "@/generated/prisma/enums";

type PlayerDocumentRecord = {
  type: PlayerDocumentType;
  status: PlayerDocumentStatus;
  createdAt: Date;
};

export type PlayerDocumentSummary = {
  total: number;
  available: number;
  approved: number;
  pending: number;
  rejected: number;
};

export function summarizePlayerDocuments(documents: PlayerDocumentRecord[]): PlayerDocumentSummary {
  const latestByType = new Map<PlayerDocumentType, PlayerDocumentRecord>();
  for (const document of documents) {
    const current = latestByType.get(document.type);
    if (!current || document.createdAt > current.createdAt) latestByType.set(document.type, document);
  }

  const latestDocuments = [...latestByType.values()];
  const approved = latestDocuments.filter((document) => document.status === PlayerDocumentStatus.APPROVED).length;
  const pending = latestDocuments.filter((document) => document.status === PlayerDocumentStatus.PENDING).length;
  const rejected = latestDocuments.filter((document) => document.status === PlayerDocumentStatus.REJECTED).length;

  return {
    total: Object.values(PlayerDocumentType).length,
    available: approved + pending,
    approved,
    pending,
    rejected,
  };
}
