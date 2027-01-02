"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { internalComplaints, organizations, processingActivities, type InternalComplaint } from "@/db/schema";
import { changedFields, describe, editSummary, FIELD_LABELS, recordActivity } from "@/lib/activity";
import { parseInternalComplaintForm } from "@/lib/internal-complaint-form";
import { todayInKenya } from "@/lib/dates";
import { fieldErrors, formValues, type FormState } from "@/lib/forms";
import { requireActiveOrg } from "@/lib/session";
import { isUuid } from "@/lib/uuid";

/** Creates or updates a complaint someone made to the organisation itself. Edits carry the record id in a hidden `id` field. */
export async function saveInternalComplaint(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, org } = await requireActiveOrg();
  const rawId = formData.get("id");
  const id = typeof rawId === "string" && rawId ? rawId : null;
  if (id && !isUuid(id)) return { message: "Complaint not found." };
  const parsed = parseInternalComplaintForm(formData, todayInKenya());
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: formValues(formData) };
  const data = parsed.data;

  // Only link an activity that belongs to this organisation.
  if (data.activityId) {
    const [activity] = await db
      .select({ id: processingActivities.id })
      .from(processingActivities)
      .where(and(eq(processingActivities.orgId, org.id), eq(processingActivities.id, data.activityId)))
      .limit(1);
    if (!activity) return { errors: { activityId: ["Choose an activity from the list."] }, values: formValues(formData) };
  }

  const result = await db.transaction(async (tx) => {
    const log = (subjectId: string, summary: string) =>
      recordActivity(tx, { orgId: org.id, actorId: user.id, area: "internal_complaint", subjectId, summary });
    let saved: InternalComplaint;
    if (id) {
      const [before] = await tx
        .select()
        .from(internalComplaints)
        .where(and(eq(internalComplaints.id, id), eq(internalComplaints.orgId, org.id)))
        .for("update");
      if (!before) return { message: "Complaint not found." };
      if (formData.get("updatedAt") !== before.updatedAt.toISOString()) {
        return {
          message: "Someone else changed this since you opened it. Reload the page to see their changes, then make yours again.",
          values: formValues(formData),
        };
      }
      const edited = changedFields(before, data, FIELD_LABELS.internalComplaint);
      // Saving without changing anything keeps the version, so it doesn't get a colleague's save refused.
      [saved] = await tx
        .update(internalComplaints)
        .set(edited.length > 0 ? data : { ...data, updatedAt: before.updatedAt })
        .where(and(eq(internalComplaints.id, id), eq(internalComplaints.orgId, org.id)))
        .returning();
      const summary = editSummary(describe.internalComplaint(saved), edited);
      if (summary) await log(id, summary);
    } else {
      // Deleting the organisation removes its complaints under this lock; one logged while it waits mustn't be left behind.
      const [current] = await tx.select({ deletedAt: organizations.deletedAt }).from(organizations).where(eq(organizations.id, org.id)).for("share");
      if (!current || current.deletedAt) return { message: "This organisation has been deleted." };
      [saved] = await tx
        .insert(internalComplaints)
        .values({ ...data, orgId: org.id })
        .returning();
      await log(saved.id, `logged ${describe.internalComplaint(saved)}`);
    }
    return { id: saved.id };
  });
  if (!("id" in result)) return result;

  revalidatePath("/", "layout");
  redirect(`/internal-complaints/${result.id}`);
}

export async function deleteInternalComplaint(id: string): Promise<void> {
  const { user, org } = await requireActiveOrg();
  if (typeof id === "string" && isUuid(id)) {
    await db.transaction(async (tx) => {
      const [gone] = await tx
        .delete(internalComplaints)
        .where(and(eq(internalComplaints.id, id), eq(internalComplaints.orgId, org.id)))
        .returning();
      if (gone) {
        await recordActivity(tx, { orgId: org.id, actorId: user.id, area: "internal_complaint", subjectId: id, summary: `deleted ${describe.internalComplaint(gone)}` });
      }
    });
  }
  revalidatePath("/", "layout");
  redirect("/internal-complaints");
}
