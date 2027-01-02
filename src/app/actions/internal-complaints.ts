"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { internalComplaints, processingActivities, type InternalComplaint } from "@/db/schema";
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

  const complaintId = await db.transaction(async (tx) => {
    const log = (subjectId: string, summary: string) =>
      recordActivity(tx, { orgId: org.id, actorId: user.id, area: "internal_complaint", subjectId, summary });
    let saved: InternalComplaint;
    if (id) {
      const [before] = await tx
        .select()
        .from(internalComplaints)
        .where(and(eq(internalComplaints.id, id), eq(internalComplaints.orgId, org.id)))
        .for("update");
      if (!before) return null;
      [saved] = await tx
        .update(internalComplaints)
        .set(data)
        .where(and(eq(internalComplaints.id, id), eq(internalComplaints.orgId, org.id)))
        .returning();
      const summary = editSummary(describe.internalComplaint(saved), changedFields(before, data, FIELD_LABELS.internalComplaint));
      if (summary) await log(id, summary);
    } else {
      [saved] = await tx
        .insert(internalComplaints)
        .values({ ...data, orgId: org.id })
        .returning();
      await log(saved.id, `logged ${describe.internalComplaint(saved)}`);
    }
    return saved.id;
  });
  if (!complaintId) return { message: "Complaint not found." };

  revalidatePath("/", "layout");
  redirect(`/internal-complaints/${complaintId}`);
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
