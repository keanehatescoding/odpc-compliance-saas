"use server";

import { and, eq, gt, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { certificateFiles as files, registrations } from "@/db/schema";
import { recordActivity } from "@/lib/activity";
import { certificateStore } from "@/lib/certificates";
import { requireActiveOrg } from "@/lib/session";
import { isUuid } from "@/lib/uuid";

export async function uploadCertificate(id: string, _previous: { ok: boolean; message: string }, data: FormData) {
  const { org, user } = await requireActiveOrg();
  const file = data.get("certificate");
  if (!isUuid(id)) return { ok: false, message: "Registration not found." };
  if (!(file instanceof File) || file.type !== "application/pdf" || !file.size || file.size > 5 * 1024 * 1024)
    return { ok: false, message: "Choose a PDF up to 5 MB." };
  const body = Buffer.from(await file.arrayBuffer());
  if (!body.subarray(0, 5).equals(Buffer.from("%PDF-")) || !body.subarray(-1024).includes("%%EOF"))
    return { ok: false, message: "Choose a complete PDF certificate." };
  const store = certificateStore();
  if (!store) return { ok: false, message: "Certificate storage is unavailable." };
  const scope = and(eq(registrations.id, id), eq(registrations.orgId, org.id));
  const [registration] = await db.select().from(registrations).where(scope);
  if (!registration) return { ok: false, message: "Registration not found." };
  const [pending] = await db.insert(files).values({ bytes: body.length }).returning();
  try {
    await store.put(pending.id, body);
    await db.transaction(async tx => {
      const [current] = await tx.select().from(registrations).where(scope).for("update");
      if (!current) throw new Error("Registration removed");
      const [linked] = await tx.update(files).set({ registrationId: id }).where(and(
        eq(files.id, pending.id), isNull(files.registrationId),
        gt(files.createdAt, new Date(Date.now() - 1800000)),
      )).returning();
      if (!linked) throw new Error("Upload expired");
      await recordActivity(tx, { orgId: org.id, actorId: user.id, area: "registration", subjectId: id, summary: "uploaded a certificate" });
    });
  } catch {
    return { ok: false, message: "Could not save the certificate. Please try again." };
  }
  revalidatePath(`/registrations/${id}`);
  return { ok: true, message: "Certificate uploaded." };
}

export async function removeCertificate(id: string, fileId: string) {
  const { org, user } = await requireActiveOrg();
  if (!isUuid(id) || !isUuid(fileId)) return;
  await db.transaction(async tx => {
    const [row] = await tx.select().from(registrations).where(and(eq(registrations.id, id), eq(registrations.orgId, org.id))).for("update");
    if (!row) return;
    const [removed] = await tx.update(files).set({ registrationId: null })
      .where(and(eq(files.registrationId, id), eq(files.id, fileId))).returning();
    if (removed) await recordActivity(tx, { orgId: org.id, actorId: user.id, area: "registration", subjectId: id, summary: "removed a certificate" });
  });
  revalidatePath(`/registrations/${id}`);
}
