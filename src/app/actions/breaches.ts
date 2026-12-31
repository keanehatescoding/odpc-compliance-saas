"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { breachActivities, breaches, breachUpdates, processingActivities, type Breach } from "@/db/schema";
import { changedFields, describe, editSummary, FIELD_LABELS, recordActivity } from "@/lib/activity";
import { BREACH_RISKS, listedDataKey, listedDataLabels, NOTIFY_WHOM, roleOf } from "@/lib/breach";
import { parseBreachForm, type BreachFormData } from "@/lib/breach-form";
import { runBreachAlerts } from "@/lib/breach-alerts";
import { formatDateTime } from "@/lib/dates";
import { createEmailSender } from "@/lib/email";
import { fieldErrors, formValues, type FormState } from "@/lib/forms";
import { requireOrgContext } from "@/lib/session";
import { isUuid } from "@/lib/uuid";

/** Creates or updates a breach. Edits carry the breach id in a hidden `id` field. */
export async function saveBreach(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, org } = await requireOrgContext();
  const rawId = formData.get("id");
  const id = typeof rawId === "string" && rawId ? rawId : null;
  if (id && !isUuid(id)) return { message: "Breach not found." };
  const parsed = parseBreachForm(formData, new Date());
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: formValues(formData) };
  const { recipientConfirmed, ...fields } = parsed.data;
  const data = { ...fields, discoveredAt: fields.discoveredAt! };

  // Only link activities that belong to this organisation.
  const requested = formData
    .getAll("activityIds")
    .map(String)
    .filter(isUuid);
  const activityIds =
    requested.length === 0
      ? []
      : (
          await db
            .select({ id: processingActivities.id })
            .from(processingActivities)
            .where(and(eq(processingActivities.orgId, org.id), inArray(processingActivities.id, requested)))
        ).map((r) => r.id);

  const result = await db.transaction(async (tx) => {
    let saved: Breach;
    let notes: string[];
    let summary: string | null;
    if (id) {
      const [before] = await tx
        .select()
        .from(breaches)
        .where(and(eq(breaches.id, id), eq(breaches.orgId, org.id)))
        .for("update");
      if (!before) return { message: "Breach not found." };
      // The role decides who had to be told, so a date recorded for one can't stand for the other.
      const minute = (d: Date | null) => d && Math.floor(d.getTime() / 60_000);
      const sameDate = before.notifiedAt && minute(before.notifiedAt) === minute(data.notifiedAt);
      if (before.role !== data.role && sameDate && !recipientConfirmed) {
        const [was, now] = [NOTIFY_WHOM[roleOf(before)], NOTIFY_WHOM[data.role]];
        return {
          errors: { notifiedAt: [`This was recorded as notifying ${was}. Enter when you notified ${now}, clear it, or confirm below.`] },
          values: formValues(formData),
        };
      }
      const linked = await tx.delete(breachActivities).where(eq(breachActivities.breachId, id)).returning();
      [saved] = await tx.update(breaches).set(data).where(eq(breaches.id, id)).returning();
      notes = changeNotes(before, data);
      summary = editSummary(
        describe.breach(saved),
        changedFields(
          { ...before, activityIds: linked.map((l) => l.activityId).sort() },
          { ...data, activityIds: [...activityIds].sort() },
          FIELD_LABELS.breach,
        ),
      );
    } else {
      [saved] = await tx
        .insert(breaches)
        .values({ ...data, orgId: org.id, reportedBy: user.id })
        .returning();
      notes = [`Breach logged. Became aware ${formatDateTime(data.discoveredAt)}.`, ...changeNotes(null, data)];
      summary = `logged ${describe.breach(saved)}`;
    }
    if (activityIds.length > 0) {
      await tx.insert(breachActivities).values(activityIds.map((activityId) => ({ breachId: saved.id, activityId })));
    }
    if (notes.length > 0) {
      await tx.insert(breachUpdates).values(notes.map((note) => ({ breachId: saved.id, userId: user.id, note })));
    }
    if (summary) await recordActivity(tx, { orgId: org.id, actorId: user.id, area: "breach", subjectId: saved.id, summary });
    return { breachId: saved.id };
  });
  if (!("breachId" in result)) return result;
  const { breachId } = result;

  // Alert the team straight away rather than waiting for the next scheduled run.
  after(() => runBreachAlerts(db, createEmailSender(), { breachId }).catch((err) => console.error(err)));

  revalidatePath("/", "layout");
  redirect(`/breaches/${breachId}`);
}

/** Incident-log entries for milestones reached in this save. */
function changeNotes(before: Breach | null, after: Omit<BreachFormData, "recipientConfirmed">): string[] {
  const whom = NOTIFY_WHOM[after.role];
  const notes: string[] = [];
  if (after.risk !== (before?.risk ?? "unassessed")) notes.push(`Risk assessed: ${BREACH_RISKS[after.risk]}.`);
  // Logged with its reasons whenever either changes, so earlier decisions can still be read.
  if (
    after.unlikelyConfirmed &&
    !(
      before?.unlikelyConfirmed &&
      listedDataKey(before.listedData) === listedDataKey(after.listedData) &&
      before.riskNotes === after.riskNotes
    )
  )
    notes.push(
      `Harm confirmed as unlikely although the breach exposed data the law takes to carry a real risk of harm (${listedDataLabels(after.listedData).join("; ")}). Reasons: ${after.riskNotes}`,
    );
  if (after.notifiedAt && (!before?.notifiedAt || before.role !== after.role)) notes.push(`Notified ${whom} on ${formatDateTime(after.notifiedAt)}.`);
  if (after.subjectsNotifiedAt && !before?.subjectsNotifiedAt)
    notes.push(`Affected people notified on ${formatDateTime(after.subjectsNotifiedAt)}.`);
  if (after.closedAt && !before?.closedAt) notes.push(`Breach closed on ${formatDateTime(after.closedAt)}.`);
  if (!after.closedAt && before?.closedAt) notes.push("Breach reopened.");
  return notes;
}

const noteSchema = z.object({
  breachId: z.string().refine(isUuid),
  note: z.string().trim().min(1, { error: "Write a note." }).max(5000, { error: "Keep notes under 5,000 characters." }),
});

export async function addBreachUpdate(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, org } = await requireOrgContext();
  const parsed = noteSchema.safeParse({ breachId: formData.get("breachId"), note: formData.get("note") ?? "" });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: formValues(formData) };
  const { breachId, note } = parsed.data;

  const [owned] = await db
    .select({ id: breaches.id })
    .from(breaches)
    .where(and(eq(breaches.id, breachId), eq(breaches.orgId, org.id)))
    .limit(1);
  if (!owned) return { message: "Breach not found." };

  await db.insert(breachUpdates).values({ breachId, userId: user.id, note });
  revalidatePath(`/breaches/${breachId}`);
  return { message: "Note added." };
}

export async function deleteBreach(id: string): Promise<void> {
  const { user, org } = await requireOrgContext();
  if (typeof id === "string" && isUuid(id)) {
    await db.transaction(async (tx) => {
      const [gone] = await tx.delete(breaches).where(and(eq(breaches.id, id), eq(breaches.orgId, org.id))).returning();
      if (gone) {
        await recordActivity(tx, { orgId: org.id, actorId: user.id, area: "breach", subjectId: id, summary: `deleted ${describe.breach(gone)}` });
      }
    });
  }
  revalidatePath("/", "layout");
  redirect("/breaches");
}
