import "server-only";

import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";

function configureCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (cloudName && apiKey && apiSecret) {
    cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
    return;
  }

  if (process.env.CLOUDINARY_URL?.trim()) {
    const config = cloudinary.config(true);
    if (config.cloud_name && config.api_key && config.api_secret) {
      cloudinary.config({ secure: true });
      return;
    }
  }

  throw new Error("Player photo storage is not configured.");
}

export function assertPlayerPhotoStorageConfigured() {
  configureCloudinary();
}

export function assertCloudinaryStorageConfigured() {
  configureCloudinary();
}

export function createPlayerPhotoPublicId(playerId: string) {
  return `players/${playerId}/profile/${randomUUID()}`;
}

export function createClubLogoPublicId(clubId: string) {
  return `clubs/${clubId}/logo/${randomUUID()}`;
}

function isExpectedPublicId(publicId: string, owner: "players" | "clubs") {
  const category = owner === "players" ? "profile" : "logo";
  return new RegExp(`^${owner}/[0-9a-f-]{36}/${category}/[0-9a-f-]{36}$`, "i").test(publicId);
}

async function uploadCloudinaryImage({ body, publicId, owner }: { body: Buffer; publicId: string; owner: "players" | "clubs" }) {
  configureCloudinary();
  if (!isExpectedPublicId(publicId, owner)) throw new Error("Cloudinary image identifier is invalid.");

  const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { public_id: publicId, resource_type: "image", overwrite: false, unique_filename: false },
      (error, uploaded) => {
        if (error || !uploaded?.secure_url || !uploaded.public_id) {
          reject(new Error("Player photo upload failed."));
          return;
        }
        resolve({ secure_url: uploaded.secure_url, public_id: uploaded.public_id });
      },
    );
    stream.end(body);
  });

  return { photoUrl: result.secure_url, photoPublicId: result.public_id };
}

export async function uploadPlayerPhoto({ body, publicId }: { body: Buffer; publicId: string }) {
  return uploadCloudinaryImage({ body, publicId, owner: "players" });
}

export async function uploadClubLogo({ body, publicId }: { body: Buffer; publicId: string }) {
  return uploadCloudinaryImage({ body, publicId, owner: "clubs" });
}

async function removeCloudinaryImage(publicId: string, owner: "players" | "clubs") {
  if (!isExpectedPublicId(publicId, owner)) throw new Error("Cloudinary image identifier is invalid.");
  configureCloudinary();
  const result = await cloudinary.uploader.destroy(publicId, { resource_type: "image", invalidate: true });
  if (result.result !== "ok" && result.result !== "not found") throw new Error("Cloudinary image cleanup was not confirmed.");
}

export async function removePlayerPhoto(publicId: string) {
  await removeCloudinaryImage(publicId, "players");
}

export async function removeClubLogo(publicId: string) {
  await removeCloudinaryImage(publicId, "clubs");
}
