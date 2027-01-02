"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { sharingRecords, processingActivities, type SharingRecord } from "@/db/schema";
import { changedFields, describe, editSummary, FIELD_LABELS, recordActivity } from "@/lib/activity";
import { parseSharingForm } from "@/lib/sharing-form";
import { todayInKenya } from "@/lib/dates";
import { fieldErrors, formValues, type FormState } from "@/lib/forms";
import { requireActiveOrg } from "@/lib/session";
import { isUuid } from "@/lib/uuid";

/** Creates or updates a record of sharing data with another organisation. Edits carry the record id in a hidden `id` field. */
export async function saveSharing(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, org } = await requireActiveOrg();
  const rawId = formData.get("id");
  const id = typeof rawId === "string" && rawId ? rawId : null;
  if (id && !isUuid(id)) return { message: "Sharing record not found." };
  const parsed = parseSharingForm(formData, todayInKenya());
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: formValues(formData) };
  const data = parsed.data;

  // Only link an activity that belongs to this organisation.
  const [activity] = await db
    .select({ id: processingActivities.id })
    .from(processingActivities)
    .where(and(eq(processingActivities.orgId, org.id), eq(processingActivities.id, data.activityId)))
    .limit(1);
  if (!activity) {
    return { errors: { activityId: ["Choose the processing activity this data belongs to."] }, values: formValues(formData) };
  }

  const sharingId = await db.transaction(async (tx) => {
    const log = (subjectId: string, summary: string) =>
      recordActivity(tx, { orgId: org.id, actorId: user.id, area: "sharing", subjectId, summary });
    let saved: SharingRecord;
    if (id) {
      const [before] = await tx
        .select()
        .from(sharingRecords)
        .where(and(eq(sharingRecords.id, id), eq(sharingRecords.orgId, org.id)))
        .for("update");
      if (!before) return null;
      [saved] = await tx
        .update(sharingRecords)
        .set(data)
        .where(and(eq(sharingRecords.id, id), eq(sharingRecords.orgId, org.id)))
        .returning();
      const summary = editSummary(describe.sharing(saved), changedFields(before, data, FIELD_LABELS.sharing));
      if (summary) await log(id, summary);
    } else {
      [saved] = await tx
        .insert(sharingRecords)
        .values({ ...data, orgId: org.id })
        .returning();
      await log(saved.id, `added ${describe.sharing(saved)}`);
    }
    return saved.id;
  });
  if (!sharingId) return { message: "Sharing record not found." };

  revalidatePath("/", "layout");
  redirect(`/sharing/${sharingId}`);
}

export async function deleteSharing(id: string): Promise<void> {
  const { user, org } = await requireActiveOrg();
  if (typeof id === "string" && isUuid(id)) {
    await db.transaction(async (tx) => {
      const [gone] = await tx
        .delete(sharingRecords)
        .where(and(eq(sharingRecords.id, id), eq(sharingRecords.orgId, org.id)))
        .returning();
      if (gone) {
        await recordActivity(tx, { orgId: org.id, actorId: user.id, area: "sharing", subjectId: id, summary: `deleted ${describe.sharing(gone)}` });
      }
    });
  }
  revalidatePath("/", "layout");
  redirect("/sharing");
}
