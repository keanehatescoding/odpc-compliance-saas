import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { and, eq, isNull, lt } from "drizzle-orm";
import type { Db } from "@/db";
import { certificateFiles as files } from "@/db/schema";

export function certificateStore() {
  const { R2_ACCOUNT_ID: account, R2_BUCKET: Bucket, R2_ACCESS_KEY_ID: accessKeyId, R2_SECRET_ACCESS_KEY: secretAccessKey } = process.env;
  if (!account || !Bucket || !accessKeyId || !secretAccessKey) return null;
  const client = new S3Client({
    region: "auto", endpoint: `https://${account}.r2.cloudflarestorage.com`,
    forcePathStyle: true, credentials: { accessKeyId, secretAccessKey },
    requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED",
    requestHandler: { requestTimeout: 30000, throwOnRequestTimeout: true },
  });
  const object = (id: string) => ({ Bucket, Key: `certificates/${id}.pdf` });
  return {
    put: (id: string, Body: Buffer) => client.send(new PutObjectCommand({ ...object(id), Body, ContentType: "application/pdf" })),
    get: (id: string) => client.send(new GetObjectCommand(object(id))),
    remove: (id: string) => client.send(new DeleteObjectCommand(object(id))),
  };
}

// Unlinked rows cover both interrupted uploads and deleted registrations.
export async function pruneCertificates(db: Db) {
  const store = certificateStore();
  if (!store) return;
  const stale = await db.select().from(files).where(and(isNull(files.registrationId),
    lt(files.createdAt, new Date(Date.now() - 3600000)))).limit(50);
  for (const file of stale) {
    try {
      await store.remove(file.id);
      await db.delete(files).where(and(eq(files.id, file.id), isNull(files.registrationId)));
    } catch {
      console.error("Certificate cleanup failed. Will retry on the next run.");
      break;
    }
  }
}
