"use server";

import { and, asc, eq, gt, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activityLog, breachActivities, breaches, breachUpdates, processingActivities, type Breach } from "@/db/schema";
import { changedFields, describe, editSummary, FIELD_LABELS, recordActivity } from "@/lib/activity";
import { BREACH_RISKS, listedDataKey, listedDataLabels, NOTIFY_WHOM, roleOf } from "@/lib/breach";
import { parseBreachForm, type BreachFormData } from "@/lib/breach-form";
import { runBreachAlerts } from "@/lib/breach-alerts";
import { formatDateTime } from "@/lib/dates";
import { createEmailSender } from "@/lib/email";
import { fieldErrors, formValues, type FormState } from "@/lib/forms";
import { requireOrgContext } from "@/lib/session";
import { isUuid } from "@/lib/uuid";

/** What a refused save says about the changes made since the form was opened. */
export type BreachFormState =
  | (NonNullable<FormState> & {
      /** `version` is what the person has now been told about; sending it back as `overwrite` saves over it. */
      changed?: { version: string; edits: string[] };
    })
  | undefined;

/**
 * Creates or updates a breach. Edits carry the breach id in a hidden `id` field, and in
 * `updatedAt` the version the form was opened on, so they can't undo a later save unnoticed.
 */
export async function saveBreach(_prev: BreachFormState, formData: FormData): Promise<BreachFormState> {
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
      const version = before.updatedAt.toISOString();
      const opened = String(formData.get("updatedAt") ?? "");
      if (opened !== version && formData.get("overwrite") !== version) {
        return { changed: { version, edits: await editsSince(tx, org.id, id, opened) }, values: formValues(formData) };
      }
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
      const edited = changedFields(
        { ...before, activityIds: linked.map((l) => l.activityId).sort() },
        { ...data, activityIds: [...activityIds].sort() },
        FIELD_LABELS.breach,
      );
      // Saving without changing anything keeps the version, so it doesn't get a colleague's save refused.
      [saved] = await tx
        .update(breaches)
        .set(edited.length > 0 ? data : { ...data, updatedAt: before.updatedAt })
        .where(eq(breaches.id, id))
        .returning();
      // The draft now goes to someone else, so its log entries have to be chosen again for them.
      if (before.role !== data.role) await tx.update(breachUpdates).set({ inNotice: false }).where(eq(breachUpdates.breachId, id));
      notes = changeNotes(before, data);
      summary = editSummary(describe.breach(saved), edited);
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
    // Dated as the breach is, so editsSince() can tell what came after a given version.
    if (summary) {
      await recordActivity(tx, { orgId: org.id, actorId: user.id, area: "breach", subjectId: saved.id, summary }, saved.updatedAt);
    }
    return { breachId: saved.id };
  });
  if (!("breachId" in result)) return result;
  const { breachId } = result;

  // Alert the team straight away rather than waiting for the next scheduled run.
  after(() => runBreachAlerts(db, createEmailSender(), { breachId }).catch((err) => console.error(err)));

  revalidatePath("/", "layout");
  redirect(`/breaches/${breachId}`);
}

/** Who changed a breach after the version a form was opened on, when and what, oldest first. */
async function editsSince(tx: Pick<typeof db, "select">, orgId: string, breachId: string, opened: string): Promise<string[]> {
  const since = new Date(opened);
  if (Number.isNaN(since.getTime())) return [];
  const rows = await tx
    .select({ actor: activityLog.actorName, summary: activityLog.summary, at: activityLog.createdAt })
    .from(activityLog)
    .where(and(eq(activityLog.orgId, orgId), eq(activityLog.subjectId, breachId), gt(activityLog.createdAt, since)))
    .orderBy(asc(activityLog.createdAt));
  return rows.map((r) => `${formatDateTime(r.at)}: ${r.actor || "Someone"} ${r.summary}`);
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
  inNotice: z.boolean(),
});

export async function addBreachUpdate(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, org } = await requireOrgContext();
  const parsed = noteSchema.safeParse({
    breachId: formData.get("breachId"),
    note: formData.get("note") ?? "",
    inNotice: formData.get("inNotice") === "on",
  });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: formValues(formData) };
  const { breachId, note, inNotice } = parsed.data;

  const message = await db.transaction(async (tx) => {
    const [owned] = await tx
      .select({ role: breaches.role })
      .from(breaches)
      .where(and(eq(breaches.id, breachId), eq(breaches.orgId, org.id)))
      .for("update");
    if (!owned) return "Breach not found.";
    // The tick was for the recipient the page named. If that has changed since, keep the note but leave it out.
    const meant = formData.get("role") === owned.role;
    await tx.insert(breachUpdates).values({ breachId, userId: user.id, note, inNotice: inNotice && meant });
    return inNotice && !meant
      ? `Note added, but left out of the draft, which now goes to ${NOTIFY_WHOM[roleOf(owned)]}. You can include it on the draft page.`
      : "Note added.";
  });
  revalidatePath(`/breaches/${breachId}`);
  return { message };
}

/** Sets which incident-log entries go into the draft notification. */
export async function chooseNoticeEntries(_prev: FormState, formData: FormData): Promise<FormState> {
  const { org } = await requireOrgContext();
  const breachId = String(formData.get("breachId") ?? "");
  const ids = (name: string) => formData.getAll(name).map(String).filter(isUuid);
  // Only the boxes this person changed, so a page opened earlier can't undo a colleague's choices.
  const shown = ids("shown");
  const wasIn = ids("wasIn");
  const chosen = ids("inNotice");

  const problem = await db.transaction(async (tx) => {
    const [owned] = isUuid(breachId)
      ? await tx
          .select({ role: breaches.role })
          .from(breaches)
          .where(and(eq(breaches.id, breachId), eq(breaches.orgId, org.id)))
          .for("update")
      : [];
    if (!owned) return "Breach not found.";
    // The entries were chosen for the recipient the page named.
    if (formData.get("role") !== owned.role) {
      return `Not saved. This draft now goes to ${NOTIFY_WHOM[roleOf(owned)]}. Reload the page, then choose the entries for them.`;
    }
    const set = async (entries: string[], inNotice: boolean) => {
      if (entries.length === 0) return;
      await tx
        .update(breachUpdates)
        .set({ inNotice })
        .where(and(eq(breachUpdates.breachId, breachId), inArray(breachUpdates.id, entries)));
    };
    await set(shown.filter((id) => wasIn.includes(id) && !chosen.includes(id)), false);
    await set(shown.filter((id) => !wasIn.includes(id) && chosen.includes(id)), true);
    return null;
  });
  if (problem) return { message: problem };
  revalidatePath(`/breaches/${breachId}`, "layout");
  return { message: "Draft updated." };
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
