"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { processingActivities, processorActivities, processors, subProcessors, type Processor } from "@/db/schema";
import { changedFields, describe, editSummary, FIELD_LABELS, recordActivity } from "@/lib/activity";
import { formatDate, todayInKenya } from "@/lib/dates";
import { fieldErrors, formValues, type FormState } from "@/lib/forms";
import { carriedOver } from "@/lib/processor";
import { parseProcessorForm, parseSubProcessorForm } from "@/lib/processor-form";
import { requireActiveOrg } from "@/lib/session";
import { isUuid } from "@/lib/uuid";

/** Creates or updates a processor. Edits carry the processor id in a hidden `id` field. */
export async function saveProcessor(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, org } = await requireActiveOrg();
  const rawId = formData.get("id");
  const id = typeof rawId === "string" && rawId ? rawId : null;
  if (id && !isUuid(id)) return { message: "Processor not found." };
  const parsed = parseProcessorForm(formData, todayInKenya());
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: formValues(formData) };
  const data = parsed.data;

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

  const processorId = await db.transaction(async (tx) => {
    const log = (subjectId: string, summary: string) =>
      recordActivity(tx, { orgId: org.id, actorId: user.id, area: "processor", subjectId, summary });
    let saved: Processor;
    if (id) {
      const [before] = await tx
        .select()
        .from(processors)
        .where(and(eq(processors.id, id), eq(processors.orgId, org.id)))
        .for("update");
      if (!before) return null;
      const linked = await tx.delete(processorActivities).where(eq(processorActivities.processorId, id)).returning();
      [saved] = await tx.update(processors).set(data).where(eq(processors.id, id)).returning();

      let fields = changedFields(
        { ...before, activityIds: linked.map((l) => l.activityId).sort() },
        { ...data, activityIds: [...activityIds].sort() },
        FIELD_LABELS.processor,
      );
      // Signing the contract gets an entry of its own, saying when.
      if (data.contractSignedOn && !before.contractSignedOn) {
        await log(id, `recorded a written contract with ${describe.processor(saved)}, signed ${formatDate(data.contractSignedOn)}`);
        fields = fields.filter((f) => f !== FIELD_LABELS.processor.contractSignedOn);
      }
      const summary = editSummary(describe.processor(saved), fields);
      if (summary) await log(id, summary);
    } else {
      [saved] = await tx
        .insert(processors)
        .values({ ...data, orgId: org.id })
        .returning();
      await log(saved.id, `added ${describe.processor(saved)}`);
    }
    if (activityIds.length > 0) {
      await tx.insert(processorActivities).values(activityIds.map((activityId) => ({ processorId: saved.id, activityId })));
    }
    return saved.id;
  });
  if (!processorId) return { message: "Processor not found." };

  revalidatePath("/", "layout");
  redirect(`/processors/${processorId}`);
}

/**
 * Deletes a processor and its sub-processors. `shownSubIds` are the
 * sub-processors the page listed: if one was added since, nothing is deleted
 * and the page says why.
 */
export async function deleteProcessor(id: string, shownSubIds: string[]): Promise<void> {
  const { user, org } = await requireActiveOrg();
  const shown = new Set(Array.isArray(shownSubIds) ? shownSubIds : []);
  let unseen = false;
  if (typeof id === "string" && isUuid(id)) {
    await db.transaction(async (tx) => {
      const mine = and(eq(processors.id, id), eq(processors.orgId, org.id));
      const [gone] = await tx.select().from(processors).where(mine).for("update");
      if (!gone) return;
      // The lock above keeps sub-processors from being added from here on.
      const current = await tx.select({ id: subProcessors.id }).from(subProcessors).where(eq(subProcessors.processorId, id));
      if (current.some((s) => !shown.has(s.id))) {
        unseen = true;
        return;
      }
      // Its sub-processors go with it, so the history names each one.
      const subs = await tx.delete(subProcessors).where(eq(subProcessors.processorId, id)).returning();
      await tx.delete(processors).where(mine);
      await recordActivity(
        tx,
        [...subs.map((s) => describe.subProcessor(s, gone)), describe.processor(gone)].map((noun) => ({
          orgId: org.id,
          actorId: user.id,
          area: "processor" as const,
          subjectId: id,
          summary: `deleted ${noun}`,
        })),
      );
    });
  }
  revalidatePath("/", "layout");
  redirect(unseen ? `/processors/${id}?kept=1` : "/processors");
}

/**
 * Creates or updates a sub-processor of `processorId`. Edits carry its id in a
 * hidden `id` field. Entries go in the processor's history.
 */
export async function saveSubProcessor(processorId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { user, org } = await requireActiveOrg();
  const rawId = formData.get("id");
  const id = typeof rawId === "string" && rawId ? rawId : null;
  if (typeof processorId !== "string" || !isUuid(processorId)) return { message: "Processor not found." };
  if (id && !isUuid(id)) return { message: "Sub-processor not found." };
  const parsed = parseSubProcessorForm(formData, todayInKenya());
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: formValues(formData) };
  const data = parsed.data;

  const problem = await db.transaction(async (tx): Promise<FormState | null> => {
    // Locked so the processor can't be deleted while this is saved.
    const [processor] = await tx
      .select()
      .from(processors)
      .where(and(eq(processors.id, processorId), eq(processors.orgId, org.id)))
      .for("update");
    if (!processor) return { message: "Processor not found." };
    const log = (summary: string) =>
      recordActivity(tx, { orgId: org.id, actorId: user.id, area: "processor", subjectId: processor.id, summary });
    const noun = describe.subProcessor(data, processor);
    if (!id) {
      await tx.insert(subProcessors).values({ ...data, processorId: processor.id });
      await log(`added ${noun}`);
      if (data.authorisedOn) await log(`recorded authorising ${noun}, on ${formatDate(data.authorisedOn)}`);
      return null;
    }
    const mine = and(eq(subProcessors.id, id), eq(subProcessors.processorId, processor.id));
    const [before] = await tx.select().from(subProcessors).where(mine);
    if (!before) return { message: "Sub-processor not found." };
    // A form opened before someone else saved would put back what they changed.
    if (formData.get("updatedAt") !== before.updatedAt.toISOString()) {
      return { message: "Someone else changed this since you opened it. Reload the page to see their changes, then make yours again." };
    }
    const carried = carriedOver(before, data);
    if (carried.length > 0 && formData.get("stillCovered") !== "on") {
      return {
        errors: {
          stillCovered: [
            `You changed who this is or what they do. The ${carried.join(" and ")} on record ${carried.length === 1 && carried[0] === "authorisation" ? "was" : "were"} for the earlier details.`,
          ],
        },
      };
    }
    await tx.update(subProcessors).set(data).where(mine);

    let fields = changedFields(before, data, FIELD_LABELS.subProcessor);
    // Authorising them gets an entry of its own, saying when.
    if (data.authorisedOn && !before.authorisedOn) {
      await log(`recorded authorising ${noun}, on ${formatDate(data.authorisedOn)}`);
      fields = fields.filter((f) => f !== FIELD_LABELS.subProcessor.authorisedOn && f !== FIELD_LABELS.subProcessor.authorisationRef);
    }
    const summary = editSummary(noun, fields);
    if (summary) await log(summary);
    if (carried.length > 0) {
      const renamed = before.name === data.name ? "" : `, recorded before as “${before.name}”`;
      await log(`confirmed that the ${carried.join(" and ")} on record still cover${carried.length === 1 && carried[0] === "authorisation" ? "s" : ""} ${noun}${renamed}`);
    }
    return null;
  });
  if (problem) return { ...problem, values: formValues(formData) };

  revalidatePath("/", "layout");
  redirect(`/processors/${processorId}`);
}

export async function deleteSubProcessor(processorId: string, id: string): Promise<void> {
  const { user, org } = await requireActiveOrg();
  if (typeof processorId !== "string" || !isUuid(processorId)) redirect("/processors");
  if (typeof id === "string" && isUuid(id)) {
    await db.transaction(async (tx) => {
      const [processor] = await tx
        .select()
        .from(processors)
        .where(and(eq(processors.id, processorId), eq(processors.orgId, org.id)))
        .for("update");
      if (!processor) return;
      const [gone] = await tx
        .delete(subProcessors)
        .where(and(eq(subProcessors.id, id), eq(subProcessors.processorId, processor.id)))
        .returning();
      if (gone) {
        await recordActivity(tx, {
          orgId: org.id,
          actorId: user.id,
          area: "processor",
          subjectId: processor.id,
          summary: `deleted ${describe.subProcessor(gone, processor)}`,
        });
      }
    });
  }
  revalidatePath("/", "layout");
  redirect(`/processors/${processorId}`);
}
