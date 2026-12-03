// utils/media/uploadMedia.ts
import { supabase } from "@/db/supabase";

export type StorageBucketName =
  | "building-images"
  | "unit-images"
  | "tenant-ids"
  | "payment-receipts";

function inferExtensionAndMime(
  uri: string,
  mimeType?: string | null,
): {
  ext: string;
  contentType: string;
} {
  const cleanUri = uri.split("?")[0].toLowerCase();
  const mime = mimeType?.toLowerCase() ?? "";

  if (mime.includes("png") || cleanUri.endsWith(".png")) {
    return { ext: "png", contentType: "image/png" };
  }
  if (mime.includes("webp") || cleanUri.endsWith(".webp")) {
    return { ext: "webp", contentType: "image/webp" };
  }
  return { ext: "jpg", contentType: "image/jpeg" };
}

export async function uploadSingleMediaUri(
  uri: string,
  bucket: StorageBucketName,
  folderPrefix: string,
): Promise<string> {
  // Already uploaded to remote storage
  if (uri.startsWith("http://") || uri.startsWith("https://")) {
    return uri;
  }

  const response = await fetch(uri);
  const arrayBuffer = await response.arrayBuffer();

  const { ext, contentType } = inferExtensionAndMime(
    uri,
    response.headers.get("content-type"),
  );
  const filePath = `${folderPrefix}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(filePath, arrayBuffer, {
      contentType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(
      `Storage upload failed (${bucket}): ${uploadError.message}`,
    );
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
  return data.publicUrl;
}

export async function uploadMultipleMediaUris(
  uris: string[],
  bucket: StorageBucketName,
  folderPrefix: string,
): Promise<string[]> {
  if (!uris.length) return [];
  return Promise.all(
    uris.map((uri) => uploadSingleMediaUri(uri, bucket, folderPrefix)),
  );
}
