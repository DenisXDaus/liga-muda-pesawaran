import assert from "node:assert/strict";
import test from "node:test";
import { PlayerDocumentStatus, PlayerDocumentType } from "@/generated/prisma/enums";
import { getPlayerRegistrationMissingData, getRegistrationAge } from "@/lib/competition-registration";

const completePlayer = {
  fullName: "Budi Santoso",
  photoUrl: "https://example.com/photo.jpg",
  birthDate: new Date("2014-05-10T00:00:00.000Z"),
  position: "Penyerang",
  jerseyNumber: 9,
  school: "SMP 1",
  address: "Pringsewu",
  guardianName: "Siti",
  guardianPhone: "08123456789",
};

test("complete biodata with a pending or approved document is eligible", () => {
  for (const status of [PlayerDocumentStatus.PENDING, PlayerDocumentStatus.APPROVED]) {
    const result = getPlayerRegistrationMissingData(completePlayer, [
      { type: PlayerDocumentType.BIRTH_CERTIFICATE, status, createdAt: new Date("2026-12-01T00:00:00Z") },
    ]);
    assert.equal(result.eligible, true);
    assert.equal(result.qualifyingDocumentCount, 1);
  }
});

test("incomplete biodata and rejected or missing documents are reported clearly", () => {
  const incomplete = getPlayerRegistrationMissingData(
    { ...completePlayer, fullName: "", photoUrl: null, position: null, jerseyNumber: null, school: null, address: null, guardianName: null, guardianPhone: null },
    [{ type: PlayerDocumentType.BIRTH_CERTIFICATE, status: PlayerDocumentStatus.REJECTED, createdAt: new Date("2026-12-01T00:00:00Z") }],
  );
  assert.equal(incomplete.eligible, false);
  assert.equal(incomplete.qualifyingDocumentCount, 0);
  assert.equal(incomplete.missing.includes("Nama lengkap"), true);
  assert.equal(incomplete.missing.includes("Dokumen PENDING atau APPROVED"), true);
});

test("only the latest document type counts in the qualifying document total", () => {
  const result = getPlayerRegistrationMissingData(completePlayer, [
    { type: PlayerDocumentType.BIRTH_CERTIFICATE, status: PlayerDocumentStatus.APPROVED, createdAt: new Date("2026-11-01T00:00:00Z") },
    { type: PlayerDocumentType.BIRTH_CERTIFICATE, status: PlayerDocumentStatus.REJECTED, createdAt: new Date("2026-12-01T00:00:00Z") },
  ]);
  assert.equal(result.eligible, false);
  assert.equal(result.qualifyingDocumentCount, 0);
});

test("registration age is calculated in Asia/Jakarta and remains a snapshot value", () => {
  assert.equal(getRegistrationAge(new Date("2014-05-10T00:00:00.000Z"), new Date("2026-05-10T03:00:00.000Z")), 12);
  assert.equal(getRegistrationAge(new Date("2014-05-11T00:00:00.000Z"), new Date("2026-05-10T03:00:00.000Z")), 11);
});
