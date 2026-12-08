// utils/media/getSignedMediaUrl.ts
import { supabase } from "@/db/supabase";

export type PrivateMediaBucket = "tenant-ids" | "payment-receipts";

export async function getSignedMediaUrl(
  bucket: PrivateMediaBucket,
  objectPath: string,
  expiresInSeconds = 3600,
): Promise<string | null> {
  if (!objectPath) return null;

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(objectPath, expiresInSeconds);

  if (error) {
    console.error(
      `Failed to create signed URL for ${bucket}/${objectPath}:`,
      error.message,
    );
    return null;
  }

  return data.signedUrl;
}
