"use server";

import { and, eq, inArray, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { dpias, processingActivities, registrations } from "@/db/schema";
import { changedFields, describe, editSummary, FIELD_LABELS, recordActivity } from "@/lib/activity";
import { todayInKenya } from "@/lib/dates";
import { pendingRiskFactors } from "@/lib/dpia";
import { fieldErrors, formValues, type FormState } from "@/lib/forms";
import { addedActivitiesChange, ropaHref, ropaParticularChange, suggestionFor, type SuggestedChange } from "@/lib/particulars";
import { ACTIVITY_TEMPLATES, activityToSave, dpiaTriggers, parseActivityForm } from "@/lib/ropa";
import { requireActiveOrg } from "@/lib/session";
import { isUuid } from "@/lib/uuid";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Where to go after a RoPA change: the list, with a suggestion to log a change
 * of registered particulars when one may be needed for a certificate held.
 */
async function afterRopaChange(tx: Tx, orgId: string, change: SuggestedChange | null): Promise<string> {
  if (!change) return ropaHref(null);
  const regs = await tx
    .select({ role: registrations.role, issuedOn: registrations.issuedOn })
    .from(registrations)
    .where(eq(registrations.orgId, orgId));
  const suggestion = suggestionFor(change, regs);
  return ropaHref(suggestion && { ...suggestion, changedOn: todayInKenya() });
}

/** Creates or updates a RoPA entry. Edits carry the activity id in a hidden `id` field. */
export async function saveActivity(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, org } = await requireActiveOrg();
  const rawId = formData.get("id");
  const id = typeof rawId === "string" && rawId ? rawId : null;
  if (id && !isUuid(id)) return { message: "Activity not found." };
  const parsed = parseActivityForm(formData);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: formValues(formData) };

  const data = activityToSave(parsed.data);
  const next = await db.transaction(async (tx) => {
    const log = (subjectId: string, summary: string) =>
      recordActivity(tx, { orgId: org.id, actorId: user.id, area: "ropa", subjectId, summary });
    if (!id) {
      const [created] = await tx.insert(processingActivities).values({ ...data, orgId: org.id }).returning();
      await log(created.id, `added ${describe.ropa(created)}`);
      return afterRopaChange(tx, org.id, ropaParticularChange(null, created));
    }
    const [before] = await tx
      .select()
      .from(processingActivities)
      .where(and(eq(processingActivities.id, id), eq(processingActivities.orgId, org.id)))
      .for("update");
    if (!before) return null;
    await tx.update(processingActivities).set(data).where(eq(processingActivities.id, id));
    const summary = editSummary(describe.ropa(data), changedFields(before, data, FIELD_LABELS.ropa));
    if (summary) await log(id, summary);

    // A DPIA written before the activity gained a risk factor may not cover it, so mark it for another look.
    const [dpia] = await tx
      .select({ id: dpias.id, title: dpias.title, newRiskFactors: dpias.newRiskFactors })
      .from(dpias)
      .where(and(eq(dpias.activityId, id), eq(dpias.orgId, org.id)))
      .for("update");
    if (dpia) {
      const factors = pendingRiskFactors(dpia.newRiskFactors, dpiaTriggers(before), dpiaTriggers({ ...before, ...data }));
      const added = factors.filter((f) => !dpia.newRiskFactors.includes(f));
      if (added.length > 0 || factors.length !== dpia.newRiskFactors.length) {
        await tx.update(dpias).set({ newRiskFactors: factors, ...(added.length > 0 ? { newRisksAt: new Date() } : {}) }).where(eq(dpias.id, dpia.id));
      }
      if (added.length > 0) {
        await recordActivity(tx, {
          orgId: org.id,
          actorId: user.id,
          area: "dpia",
          subjectId: dpia.id,
          summary: `marked ${describe.dpia(dpia)} for review, as its activity has new risk factors: ${added.join("; ")}`,
        });
      }
    }
    return afterRopaChange(tx, org.id, ropaParticularChange(before, { ...before, ...data }));
  });
  if (!next) return { message: "Activity not found." };

  revalidatePath("/", "layout");
  redirect(next);
}

export async function deleteActivity(id: string): Promise<void> {
  const { user, org } = await requireActiveOrg();
  let next = ropaHref(null);
  if (typeof id === "string" && isUuid(id)) {
    next = await db.transaction(async (tx) => {
      const ofOrg = and(eq(processingActivities.id, id), eq(processingActivities.orgId, org.id));
      // Lock the activity before its DPIA, in the same order as saveActivity.
      await tx.select({ id: processingActivities.id }).from(processingActivities).where(ofOrg).for("update");
      // The DPIA stays, without an activity, so there are no new risk factors left to check it against.
      await tx
        .update(dpias)
        .set({ newRiskFactors: [] })
        .where(and(eq(dpias.activityId, id), eq(dpias.orgId, org.id), ne(dpias.newRiskFactors, [])));
      const [gone] = await tx.delete(processingActivities).where(ofOrg).returning();
      if (gone) {
        await recordActivity(tx, { orgId: org.id, actorId: user.id, area: "ropa", subjectId: id, summary: `deleted ${describe.ropa(gone)}` });
      }
      return afterRopaChange(tx, org.id, gone ? ropaParticularChange(gone, null) : null);
    });
  }
  revalidatePath("/", "layout");
  redirect(next);
}

/** Adds the selected sector templates to the organisation's RoPA, skipping any already added. */
export async function addTemplates(formData: FormData): Promise<void> {
  const { user, org } = await requireActiveOrg();
  const ids = new Set(formData.getAll("templateId").map(String));
  const chosen = ACTIVITY_TEMPLATES.filter((t) => ids.has(t.id));
  let next = ropaHref(null);
  if (chosen.length > 0) {
    const existing = await db
      .select({ templateId: processingActivities.templateId })
      .from(processingActivities)
      .where(
        and(
          eq(processingActivities.orgId, org.id),
          inArray(
            processingActivities.templateId,
            chosen.map((t) => t.id),
          ),
        ),
      );
    const have = new Set(existing.map((e) => e.templateId));
    const rows = chosen
      .filter((t) => !have.has(t.id))
      .map(({ id, sectors: _sectors, ...t }) => ({ ...t, orgId: org.id, templateId: id }));
    // The unique (org_id, template_id) index makes concurrent submissions safe.
    if (rows.length > 0) {
      next = await db.transaction(async (tx) => {
        const added = await tx.insert(processingActivities).values(rows).onConflictDoNothing().returning();
        await recordActivity(
          tx,
          added.map((a) => ({
            orgId: org.id,
            actorId: user.id,
            area: "ropa" as const,
            subjectId: a.id,
            summary: `added ${describe.ropa(a)} from a sector template`,
          })),
        );
        return afterRopaChange(tx, org.id, addedActivitiesChange(added));
      });
    }
  }
  revalidatePath("/", "layout");
  redirect(next);
}
