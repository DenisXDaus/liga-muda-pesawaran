import "server-only";

import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let cachedConfig: { client: S3Client; bucket: string } | undefined;

function getConfig() {
  if (cachedConfig) return cachedConfig;
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() ||
    process.env.B2_KEY_ID?.trim() ||
    process.env.B2_APPLICATION_KEY_ID?.trim() ||
    process.env.B2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() ||
    process.env.B2_APPLICATION_KEY?.trim() ||
    process.env.B2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET_NAME?.trim() || process.env.B2_BUCKET_NAME?.trim();
  const configuredEndpoint = process.env.R2_ENDPOINT?.trim() ||
    process.env.B2_ENDPOINT?.trim() ||
    process.env.B2_S3_ENDPOINT?.trim();
  if (!accessKeyId || !secretAccessKey || !bucket || (!configuredEndpoint && !accountId)) {
    throw new Error("Private document storage is not configured.");
  }

  const endpoint = configuredEndpoint ?? `https://${accountId}.r2.cloudflarestorage.com`;
  let endpointUrl: URL;
  try {
    endpointUrl = new URL(endpoint);
  } catch {
    throw new Error("Private document storage endpoint is invalid.");
  }
  if (
    endpointUrl.protocol !== "https:" ||
    !(endpointUrl.hostname.endsWith(".r2.cloudflarestorage.com") ||
      /^s3\.[a-z0-9-]+\.backblazeb2\.com$/i.test(endpointUrl.hostname)) ||
    endpointUrl.username || endpointUrl.password ||
    endpointUrl.pathname !== "/" || endpointUrl.search || endpointUrl.hash
  ) {
    throw new Error("Private document storage endpoint is invalid.");
  }

  const backblazeRegion = endpointUrl.hostname.match(/^s3\.([a-z0-9-]+)\.backblazeb2\.com$/i)?.[1];

  cachedConfig = {
    bucket,
    client: new S3Client({
      region: backblazeRegion ?? "auto",
      endpoint: endpointUrl.origin,
      credentials: { accessKeyId, secretAccessKey },
    }),
  };
  return cachedConfig;
}

export function assertPrivatePlayerDocumentStorageConfigured() {
  getConfig();
}

export async function putPrivatePlayerDocument({
  key,
  body,
  contentType,
}: {
  key: string;
  body: Buffer;
  contentType: string;
}) {
  const { client, bucket } = getConfig();
  await client.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: body,
    ContentLength: body.byteLength,
    ContentType: contentType,
    ContentDisposition: "inline",
    CacheControl: "private, no-store",
  }));
}

export async function removePrivatePlayerDocument(key: string) {
  const { client, bucket } = getConfig();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

export async function createPrivatePlayerDocumentUrl(key: string) {
  const { client, bucket } = getConfig();
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentDisposition: "inline",
      ResponseCacheControl: "private, no-store",
    }),
    { expiresIn: 60 },
  );
}
