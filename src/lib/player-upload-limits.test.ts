import assert from "node:assert/strict";
import test from "node:test";
import {
  getPlayerDocumentSizeError,
  MAX_PLAYER_DOCUMENT_SIZE,
} from "@/lib/player-upload-limits";

test("small documents and the exact size limit are accepted", () => {
  assert.equal(getPlayerDocumentSizeError(153_799), null);
  assert.equal(getPlayerDocumentSizeError(MAX_PLAYER_DOCUMENT_SIZE), null);
});

test("oversized documents report the exact byte count received", () => {
  const error = getPlayerDocumentSizeError(MAX_PLAYER_DOCUMENT_SIZE + 1);

  assert.match(error ?? "", /3\.145\.729 byte/);
  assert.match(error ?? "", /3\.145\.728 byte/);
});

test("empty or invalid file sizes are rejected", () => {
  assert.match(getPlayerDocumentSizeError(0) ?? "", /kosong/);
  assert.match(getPlayerDocumentSizeError(Number.NaN) ?? "", /tidak valid/);
});
