// utils/media/uploadMedia.ts
import { supabase } from "@/db/supabase";

export type MediaBucket =
  | "building-images"
  | "unit-images"
  | "tenant-ids"
  | "payment-receipts";

export type PublicMediaBucket = "building-images" | "unit-images";
export type PrivateMediaBucket = "tenant-ids" | "payment-receipts";

export interface UploadMediaOptions {
  bucket: MediaBucket;
  uri: string;
  folderPath?: string;
  fileName?: string;
  contentType?: string;
  upsert?: boolean;
  /** Optional override in bytes; defaults to the bucket's configured limit. */
  maxSizeBytes?: number;
}

export interface UploadMultipleMediaOptions {
  bucket: MediaBucket;
  uris: string[];
  folderPath?: string;
  contentType?: string;
  upsert?: boolean;
  maxSizeBytes?: number;
}

export interface UploadMediaResult {
  bucket: MediaBucket;
  /** Storage object path inside the bucket (use this to generate signed URLs for private buckets). */
  path: string;
  /** Public URL for public buckets; null for private buckets. */
  publicUrl: string | null;
  /** Convenience value: publicUrl for public buckets, storage path for private buckets. */
  storedValue: string;
}

const PRIVATE_BUCKETS = new Set<MediaBucket>([
  "tenant-ids",
  "payment-receipts",
]);

const MB = 1024 * 1024;

/** Client-side size limits aligned with your Supabase `storage.buckets` configuration. */
export const BUCKET_MAX_SIZE_BYTES: Record<MediaBucket, number> = {
  "building-images": 5 * MB,
  "unit-images": 5 * MB,
  "tenant-ids": 10 * MB,
  "payment-receipts": 10 * MB,
};

function formatBytesToMB(bytes: number): string {
  const mb = bytes / MB;
  return Number.isInteger(mb) ? `${mb} MB` : `${mb.toFixed(1)} MB`;
}

function isPrivateBucket(bucket: MediaBucket): bucket is PrivateMediaBucket {
  return PRIVATE_BUCKETS.has(bucket);
}

function getExtensionFromUri(uri: string): string {
  const cleanUri = uri.split("?")[0].split("#")[0];
  const lastDot = cleanUri.lastIndexOf(".");
  const lastSlash = Math.max(
    cleanUri.lastIndexOf("/"),
    cleanUri.lastIndexOf("\\"),
  );

  if (lastDot > lastSlash && lastDot !== -1) {
    const ext = cleanUri.slice(lastDot + 1).toLowerCase();
    if (/^[a-z0-9]{2,5}$/.test(ext)) {
      return ext === "jpg" ? "jpg" : ext;
    }
  }

  return "jpg";
}

function inferContentType(ext: string, explicit?: string): string {
  if (explicit) return explicit;
  switch (ext.toLowerCase()) {
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "heic":
      return "image/heic";
    case "heif":
      return "image/heif";
    case "pdf":
      return "application/pdf";
    case "jpg":
    case "jpeg":
    default:
      return "image/jpeg";
  }
}

function sanitizeSegment(segment: string): string {
  return segment.replace(/^\/+|\/+$/g, "").replace(/[^a-zA-Z0-9._/-]/g, "_");
}

function buildObjectPath(
  ext: string,
  folderPath?: string,
  fileName?: string,
): string {
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const resolvedName = fileName
    ? sanitizeSegment(fileName)
    : `${uniqueSuffix}.${ext}`;

  const finalFileName = resolvedName.includes(".")
    ? resolvedName
    : `${resolvedName}.${ext}`;

  if (folderPath) {
    const cleanFolder = sanitizeSegment(folderPath);
    return cleanFolder ? `${cleanFolder}/${finalFileName}` : finalFileName;
  }

  return finalFileName;
}

async function uriToArrayBuffer(uri: string): Promise<ArrayBuffer> {
  const response = await fetch(uri);
  if (!response.ok) {
    throw new Error(
      `Failed to read local media URI (${response.status}): ${uri}`,
    );
  }
  return await response.arrayBuffer();
}

/**
 * Normalizes either a full Supabase public URL or a raw storage object path
 * into the relative path inside `bucket` required by `.remove()`.
 */
export function extractStoragePath(
  bucket: MediaBucket,
  urlOrPath: string,
): string {
  const cleanValue = urlOrPath.split("?")[0].split("#")[0].trim();
  const publicPrefix = `/storage/v1/object/public/${bucket}/`;
  const idx = cleanValue.indexOf(publicPrefix);

  if (idx !== -1) {
    return decodeURIComponent(cleanValue.slice(idx + publicPrefix.length));
  }

  return cleanValue.replace(/^\/+/, "");
}

export async function uploadMedia({
  bucket,
  uri,
  folderPath,
  fileName,
  contentType,
  upsert = false,
  maxSizeBytes,
}: UploadMediaOptions): Promise<UploadMediaResult> {
  if (!uri) {
    throw new Error("A media URI is required for upload.");
  }

  // Already a remote URL
  if (/^https?:\/\//i.test(uri)) {
    const isPrivate = isPrivateBucket(bucket);
    return {
      bucket,
      path: extractStoragePath(bucket, uri),
      publicUrl: isPrivate ? null : uri,
      storedValue: uri,
    };
  }

  const arrayBuffer = await uriToArrayBuffer(uri);
  const limitBytes = maxSizeBytes ?? BUCKET_MAX_SIZE_BYTES[bucket];

  if (arrayBuffer.byteLength > limitBytes) {
    throw new Error(
      `File is too large (${formatBytesToMB(arrayBuffer.byteLength)}). Maximum allowed size is ${formatBytesToMB(limitBytes)}.`,
    );
  }

  const ext = getExtensionFromUri(uri);
  const resolvedContentType = inferContentType(ext, contentType);
  const objectPath = buildObjectPath(ext, folderPath, fileName);

  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(objectPath, arrayBuffer, {
      contentType: resolvedContentType,
      upsert,
    });

  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }

  const savedPath = data?.path ?? objectPath;

  if (isPrivateBucket(bucket)) {
    return {
      bucket,
      path: savedPath,
      publicUrl: null,
      storedValue: savedPath,
    };
  }

  const { data: publicUrlData } = supabase.storage
    .from(bucket)
    .getPublicUrl(savedPath);

  const publicUrl = publicUrlData.publicUrl;

  return {
    bucket,
    path: savedPath,
    publicUrl,
    storedValue: publicUrl,
  };
}

/**
 * Convenience helper for callers that only need a single string to save in DB:
 * - Public buckets return `publicUrl`
 * - Private buckets return the storage `path`
 */
export async function uploadMediaAndGetReference(
  options: UploadMediaOptions,
): Promise<string> {
  const result = await uploadMedia(options);
  return result.storedValue;
}

/**
 * Uploads multiple local media URIs in parallel while preserving existing remote URLs.
 */
export async function uploadMultipleMedia({
  bucket,
  uris,
  folderPath,
  contentType,
  upsert = false,
  maxSizeBytes,
}: UploadMultipleMediaOptions): Promise<UploadMediaResult[]> {
  if (!uris.length) return [];

  return Promise.all(
    uris.map((uri) =>
      uploadMedia({
        bucket,
        uri,
        folderPath,
        contentType,
        upsert,
        maxSizeBytes,
      }),
    ),
  );
}

/**
 * Convenience batch helper returning an array of strings ready to save in DB.
 */
export async function uploadMultipleMediaAndGetReferences(
  options: UploadMultipleMediaOptions,
): Promise<string[]> {
  const results = await uploadMultipleMedia(options);
  return results.map((res) => res.storedValue);
}

/**
 * Deletes a single file from a bucket using either its publicUrl or storage path.
 */
export async function deleteMedia(
  bucket: MediaBucket,
  urlOrPath: string,
): Promise<void> {
  if (!urlOrPath) return;
  await deleteMultipleMedia(bucket, [urlOrPath]);
}

/**
 * Deletes multiple files from a bucket in a single storage request.
 * Accepts full public URLs, raw storage paths, or a mix of both.
 */
export async function deleteMultipleMedia(
  bucket: MediaBucket,
  urlsOrPaths: string[],
): Promise<void> {
  const paths = urlsOrPaths
    .filter(Boolean)
    .map((item) => extractStoragePath(bucket, item))
    .filter(Boolean);

  if (!paths.length) return;

  const { error } = await supabase.storage.from(bucket).remove(paths);

  if (error) {
    throw new Error(`Delete failed: ${error.message}`);
  }
}

// // utils/media/uploadMedia.ts
// import { supabase } from "@/db/supabase";

// export type StorageBucketName =
//   | "building-images"
//   | "unit-images"
//   | "tenant-ids"
//   | "payment-receipts";

// function inferExtensionAndMime(
//   uri: string,
//   mimeType?: string | null,
// ): {
//   ext: string;
//   contentType: string;
// } {
//   const cleanUri = uri.split("?")[0].toLowerCase();
//   const mime = mimeType?.toLowerCase() ?? "";

//   if (mime.includes("png") || cleanUri.endsWith(".png")) {
//     return { ext: "png", contentType: "image/png" };
//   }
//   if (mime.includes("webp") || cleanUri.endsWith(".webp")) {
//     return { ext: "webp", contentType: "image/webp" };
//   }
//   return { ext: "jpg", contentType: "image/jpeg" };
// }

// export async function uploadSingleMediaUri(
//   uri: string,
//   bucket: StorageBucketName,
//   folderPrefix: string,
// ): Promise<string> {
//   // Already uploaded to remote storage
//   if (uri.startsWith("http://") || uri.startsWith("https://")) {
//     return uri;
//   }

//   const response = await fetch(uri);
//   const arrayBuffer = await response.arrayBuffer();

//   const { ext, contentType } = inferExtensionAndMime(
//     uri,
//     response.headers.get("content-type"),
//   );
//   const filePath = `${folderPrefix}/${Date.now()}-${Math.random()
//     .toString(36)
//     .slice(2, 8)}.${ext}`;

//   const { error: uploadError } = await supabase.storage
//     .from(bucket)
//     .upload(filePath, arrayBuffer, {
//       contentType,
//       upsert: false,
//     });

//   if (uploadError) {
//     throw new Error(
//       `Storage upload failed (${bucket}): ${uploadError.message}`,
//     );
//   }

//   const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
//   return data.publicUrl;
// }

// export async function uploadMultipleMediaUris(
//   uris: string[],
//   bucket: StorageBucketName,
//   folderPrefix: string,
// ): Promise<string[]> {
//   if (!uris.length) return [];
//   return Promise.all(
//     uris.map((uri) => uploadSingleMediaUri(uri, bucket, folderPrefix)),
//   );
// }
