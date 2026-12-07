export const MAX_PLAYER_DOCUMENT_SIZE = 3 * 1024 * 1024;
export const MAX_PLAYER_PHOTO_SIZE = 5 * 1024 * 1024;
export const MAX_PLAYER_UPLOAD_SIZE = 20 * 1024 * 1024;

export function getPlayerDocumentSizeError(size: number): string | null {
  if (!Number.isSafeInteger(size) || size < 1) {
    return "File kosong atau ukuran file tidak valid.";
  }
  if (size > MAX_PLAYER_DOCUMENT_SIZE) {
    return `Server menerima file ${size.toLocaleString("id-ID")} byte; batasnya ${MAX_PLAYER_DOCUMENT_SIZE.toLocaleString("id-ID")} byte (3 MiB).`;
  }
  return null;
}
