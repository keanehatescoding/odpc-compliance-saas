"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { memberships, processingActivities, registrations, setupProgress } from "@/db/schema";
import { describe, recordActivity } from "@/lib/activity";
import { todayInKenya } from "@/lib/dates";
import type { Sector } from "@/lib/dpa";
import { addedActivitiesChange, ropaHref, suggestionFor } from "@/lib/particulars";
import { templatesForSector } from "@/lib/ropa";
import { requireActiveOrg } from "@/lib/session";
import { draftSchema, setupRegistration, type Draft } from "@/lib/setup";

export async function saveSetup(orgId: string, draft: Draft, intent: "skip" | "save" | "finish") {
  const { user, org } = await requireActiveOrg();
  if (orgId !== org.id) return "Your organisation changed. Reload this page.";
  const d = draftSchema.parse(draft);
  const userId = user.id;
  const target = [setupProgress.userId, setupProgress.orgId];
  const result = await db.transaction(async tx => {
    const [member] = await tx.select().from(memberships)
      .where(and(eq(memberships.orgId, orgId), eq(memberships.userId, userId))).for("update");
    if (!member) return { error: "Your membership changed. Reload this page." };
    const [progress] = await tx.select().from(setupProgress)
      .where(and(eq(setupProgress.orgId, orgId), eq(setupProgress.userId, userId)));
    if (progress?.finished) return { url: "/dashboard" };
    if (intent !== "finish") {
      await tx.insert(setupProgress).values({ orgId, userId, draft: d })
        .onConflictDoUpdate({ target, set: { draft: d } });
      return { url: intent === "skip" ? "/dashboard" : null };
    }

    const regs = await tx.select().from(registrations).where(eq(registrations.orgId, orgId));
    const templates = templatesForSector(org.sector as Sector).filter(t => d.selected.includes(t.id));
    const [existing] = await tx.select({ id: processingActivities.id }).from(processingActivities)
      .where(eq(processingActivities.orgId, orgId)).limit(1);
    if (!existing && !templates.length && !d.other) return { error: "Choose an activity or select Other." };
    if (!regs.length) {
      const parsed = setupRegistration(d, todayInKenya());
      if (parsed.error) return { error: parsed.error };
      if (parsed.data) {
        const [reg] = await tx.insert(registrations).values({ ...parsed.data, orgId }).onConflictDoNothing().returning();
        if (reg) {
          regs.push(reg);
          await recordActivity(tx, { orgId, actorId: userId, area: "registration", subjectId: reg.id, summary: "added " + describe.registration(reg) });
        }
      }
    }
    const rows = templates.map(({ id, sectors: _sectors, ...t }) => ({ ...t, templateId: id, orgId }));
    const added = rows.length ? await tx.insert(processingActivities).values(rows).onConflictDoNothing().returning() : [];
    await recordActivity(tx, added.map(a => ({
      orgId, actorId: userId, area: "ropa" as const, subjectId: a.id, summary: "added " + describe.ropa(a) + " from a sector template",
    })));
    await tx.insert(setupProgress).values({ orgId, userId, finished: true })
      .onConflictDoUpdate({ target, set: { finished: true, draft: null } });
    const change = addedActivitiesChange(added);
    const suggestion = change && suggestionFor(change, regs);
    return { url: suggestion ? ropaHref({ ...suggestion, changedOn: todayInKenya() }) : d.other ? "/ropa/new" : "/dashboard" };
  });
  if (result.error) return result.error;
  if (result.url) {
    revalidatePath("/", "layout");
    redirect(result.url);
  }
}
