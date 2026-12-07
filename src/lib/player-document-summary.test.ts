import assert from "node:assert/strict";
import test from "node:test";
import { PlayerDocumentStatus, PlayerDocumentType } from "@/generated/prisma/enums";
import { summarizePlayerDocuments } from "@/lib/player-document-summary";

test("document completion counts the latest non-rejected document per required type", () => {
  const summary = summarizePlayerDocuments([
    { type: PlayerDocumentType.DIPLOMA, status: PlayerDocumentStatus.APPROVED, createdAt: new Date("2026-01-01T00:00:00Z") },
    { type: PlayerDocumentType.DIPLOMA, status: PlayerDocumentStatus.REJECTED, createdAt: new Date("2026-02-01T00:00:00Z") },
    { type: PlayerDocumentType.REPORT_CARD, status: PlayerDocumentStatus.PENDING, createdAt: new Date("2026-02-01T00:00:00Z") },
    { type: PlayerDocumentType.BIRTH_CERTIFICATE, status: PlayerDocumentStatus.APPROVED, createdAt: new Date("2026-02-01T00:00:00Z") },
  ]);

  assert.deepEqual(summary, { total: 5, available: 2, approved: 1, pending: 1, rejected: 1 });
});
