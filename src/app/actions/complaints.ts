"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { db } from "@/db";
import { complaintAlertLog, complaints } from "@/db/schema";
import { changedFields, describe, editSummary, FIELD_LABELS, recordActivity } from "@/lib/activity";
import { runComplaintAlerts } from "@/lib/complaint-alerts";
import { parseComplaintForm } from "@/lib/complaint-form";
import { formatDate, todayInKenya } from "@/lib/dates";
import { createEmailSender } from "@/lib/email";
import { fieldErrors, formValues, type FormState } from "@/lib/forms";
import { requireActiveOrg } from "@/lib/session";
import { isUuid } from "@/lib/uuid";

/** Creates or updates an ODPC complaint or notice. Edits carry its id in a hidden `id` field. */
export async function saveComplaint(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, org } = await requireActiveOrg();
  const rawId = formData.get("id");
  const id = typeof rawId === "string" && rawId ? rawId : null;
  if (id && !isUuid(id)) return { message: "Complaint not found." };
  const values = formValues(formData);

  const outcome = await db.transaction(async (tx) => {
    // Lock the row first: its stored dates decide whether the submitted
    // deadline is the unchanged default and should follow a corrected received
    // date, so they are needed before the form is validated.
    const [before] = id
      ? await tx
          .select()
          .from(complaints)
          .where(and(eq(complaints.id, id), eq(complaints.orgId, org.id)))
          .for("update")
      : [];
    if (id && !before) return { kind: "not_found" as const };
    // A form opened before someone else saved would put back what they changed,
    // such as erasing the response or closure they recorded.
    if (before && formData.get("updatedAt") !== before.updatedAt.toISOString()) return { kind: "stale" as const };

    const parsed = parseComplaintForm(formData, todayInKenya(), before);
    if (!parsed.success) return { kind: "invalid" as const, state: { errors: fieldErrors(parsed.error), values } };
    const data = parsed.data;

    const log = (subjectId: string, summary: string) =>
      recordActivity(tx, { orgId: org.id, actorId: user.id, area: "complaint", subjectId, summary });
    if (!id || !before) {
      const [saved] = await tx
        .insert(complaints)
        .values({ ...data, orgId: org.id, loggedBy: user.id })
        .returning({ id: complaints.id });
      await log(saved.id, `logged ${describe.complaint(data)}`);
      return { kind: "saved" as const, id: saved.id };
    }
    await tx
      .update(complaints)
      .set(data)
      .where(and(eq(complaints.id, id), eq(complaints.orgId, org.id)));
    // Alerts sent for the old deadline say nothing about the new one.
    if (before.dueOn !== data.dueOn) {
      await tx.delete(complaintAlertLog).where(eq(complaintAlertLog.complaintId, id));
    }

    let fields = changedFields(before, data, FIELD_LABELS.complaint);
    // Responding and the ODPC closing it each get an entry of their own, saying when.
    if (data.respondedOn && !before.respondedOn) {
      await log(id, `recorded the response to ${describe.complaint(data)}, sent on ${formatDate(data.respondedOn)}`);
      fields = fields.filter((f) => f !== FIELD_LABELS.complaint.respondedOn && f !== FIELD_LABELS.complaint.response);
    }
    if (data.closedOn && !before.closedOn) {
      await log(id, `closed ${describe.complaint(data)} on ${formatDate(data.closedOn)}`);
      fields = fields.filter((f) => f !== FIELD_LABELS.complaint.closedOn && f !== FIELD_LABELS.complaint.outcome);
    }
    const summary = editSummary(describe.complaint(data), fields);
    if (summary) await log(id, summary);
    return { kind: "saved" as const, id };
  });

  if (outcome.kind === "not_found") return { message: "Complaint not found." };
  if (outcome.kind === "stale") {
    return {
      message: "Someone else changed this since you opened it. Reload the page to see their changes, then make yours again.",
      values,
    };
  }
  if (outcome.kind === "invalid") return outcome.state;

  // One logged close to its deadline alerts the team now, not at the next scheduled run.
  // A failure is only logged. If the send fails or every recipient is rejected,
  // the claim is released and the next scheduled run retries it. If only some
  // are rejected, the rest are marked sent and the rejected ones aren't
  // retried. If marking it sent fails, the claim stands until its lease runs
  // out, and a run after that sends it again. The error itself isn't logged:
  // it can name recipients or quote the mail server, and the scheduled run's
  // report (behind CRON_SECRET) already carries it.
  after(() =>
    runComplaintAlerts(db, createEmailSender(), { complaintId: outcome.id })
      .then((r) => r.failed.forEach((f) => console.error(`Complaint alert for ${f.complaintId} failed`)))
      .catch((err) => console.error(err)),
  );

  revalidatePath("/", "layout");
  redirect(`/complaints/${outcome.id}`);
}

export async function deleteComplaint(id: string): Promise<void> {
  const { user, org } = await requireActiveOrg();
  if (typeof id === "string" && isUuid(id)) {
    await db.transaction(async (tx) => {
      const [gone] = await tx
        .delete(complaints)
        .where(and(eq(complaints.id, id), eq(complaints.orgId, org.id)))
        .returning();
      if (gone) {
        await recordActivity(tx, { orgId: org.id, actorId: user.id, area: "complaint", subjectId: id, summary: `deleted ${describe.complaint(gone)}` });
      }
    });
  }
  revalidatePath("/", "layout");
  redirect("/complaints");
}
