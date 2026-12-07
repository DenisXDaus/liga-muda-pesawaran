import "server-only";

import { extname } from "node:path";
import type { PlayerDocumentType } from "@/generated/prisma/enums";
import { getPlayerDocumentSizeError, MAX_PLAYER_PHOTO_SIZE } from "@/lib/player-upload-limits";

export { MAX_PLAYER_DOCUMENT_SIZE, MAX_PLAYER_PHOTO_SIZE, MAX_PLAYER_UPLOAD_SIZE } from "@/lib/player-upload-limits";

export type PlayerUploadField =
  | "photo"
  | "document_DIPLOMA"
  | "document_REPORT_CARD"
  | "document_BIRTH_CERTIFICATE"
  | "document_FAMILY_CARD"
  | "document_NIS_SUPPORT";

export class PlayerUploadValidationError extends Error {
  constructor(readonly field: PlayerUploadField, message: string) {
    super(message);
    this.name = "PlayerUploadValidationError";
  }
}

export type ValidatedPlayerUpload = {
  body: Buffer;
  contentType: string;
  extension: string;
};

const documentFileTypes = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
} as const;

const photoFileTypes = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
} as const;

export async function validatePlayerDocumentFile(
  file: File,
  type: PlayerDocumentType,
): Promise<ValidatedPlayerUpload> {
  const field = `document_${type}` as PlayerUploadField;
  const sizeError = getPlayerDocumentSizeError(file.size);
  if (sizeError) throw new PlayerUploadValidationError(field, sizeError);

  const extension = extname(file.name).toLowerCase() as keyof typeof documentFileTypes;
  const expectedMime = documentFileTypes[extension];
  if (!expectedMime || file.type !== expectedMime) {
    throw new PlayerUploadValidationError(field, "Gunakan file PDF, JPG, atau PNG dengan ekstensi dan tipe yang sesuai.");
  }

  const body = Buffer.from(await file.arrayBuffer());
  if (!matchesFileSignature(body, expectedMime)) {
    throw new PlayerUploadValidationError(field, "Isi dokumen tidak sesuai dengan format file.");
  }

  return { body, contentType: expectedMime, extension };
}

export async function validatePlayerPhotoFile(file: File): Promise<ValidatedPlayerUpload> {
  const field = "photo";
  if (file.size < 1 || file.size > MAX_PLAYER_PHOTO_SIZE) {
    throw new PlayerUploadValidationError(field, "Ukuran foto maksimal 5 MB.");
  }

  const extension = extname(file.name).toLowerCase() as keyof typeof photoFileTypes;
  const expectedMime = photoFileTypes[extension];
  if (!expectedMime || file.type !== expectedMime) {
    throw new PlayerUploadValidationError(field, "Gunakan foto JPG, PNG, atau WebP dengan ekstensi dan tipe yang sesuai.");
  }

  const body = Buffer.from(await file.arrayBuffer());
  if (!matchesFileSignature(body, expectedMime)) {
    throw new PlayerUploadValidationError(field, "Isi foto tidak sesuai dengan format file.");
  }

  return { body, contentType: expectedMime, extension };
}

export function getOptionalUpload(formData: FormData, name: PlayerUploadField): File | null {
  const values = formData.getAll(name);
  if (values.length > 1) {
    throw new PlayerUploadValidationError(name, "Pilih satu file untuk setiap jenis upload.");
  }

  const value = values[0];
  if (value === undefined) return null;
  if (typeof value === "string") {
    if (!value) return null;
    throw new PlayerUploadValidationError(name, "File upload tidak valid.");
  }
  if (value.size === 0) return null;
  return value;
}

function matchesFileSignature(body: Buffer, contentType: string) {
  if (contentType === "application/pdf") return body.subarray(0, 5).toString("ascii") === "%PDF-";
  if (contentType === "image/jpeg") return body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff;
  if (contentType === "image/png") return body.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (contentType === "image/webp") return body.subarray(0, 4).toString("ascii") === "RIFF" && body.subarray(8, 12).toString("ascii") === "WEBP";
  return false;
}
