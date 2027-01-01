"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { NO_PURPOSE_TICKED } from "@/components/registration-check";
import { organizations, registrations } from "@/db/schema";
import { changedFields, describe, editSummary, FIELD_LABELS, recordActivity } from "@/lib/activity";
import { todayInKenya } from "@/lib/dates";
import { ORG_KIND_KEYS, ORG_KINDS, type OrgKind } from "@/lib/dpa";
import { fieldErrors, formValues, type FormState } from "@/lib/forms";
import { checkRegistration } from "@/lib/registration-check";
import { parseRegistrationForm } from "@/lib/registration-form";
import { savedAnswersSchema } from "@/lib/saved-registration-check";
import { requireActiveOrg } from "@/lib/session";
import { isUuid } from "@/lib/uuid";

const checkSchema = savedAnswersSchema.extend({
  kind: z.enum(ORG_KIND_KEYS as [OrgKind, ...OrgKind[]], { error: "Choose what kind of organisation it is." }),
});

/** Creates or updates a registration. Edits carry the registration id in a hidden `id` field. */
export async function saveRegistration(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, org } = await requireActiveOrg();
  const rawId = formData.get("id");
  const id = typeof rawId === "string" && rawId ? rawId : null;
  if (id && !isUuid(id)) return { message: "Registration not found." };
  const values = formValues(formData);

  const outcome = await db.transaction(async (tx) => {
    // Lock the row first: its stored dates decide whether the submitted expiry
    // is the unchanged 24-month default and should follow a corrected issue
    // date, so they are needed before the form is validated.
    const [before] = id
      ? await tx
          .select()
          .from(registrations)
          .where(and(eq(registrations.id, id), eq(registrations.orgId, org.id)))
          .for("update")
      : [];

    const parsed = parseRegistrationForm(formData, todayInKenya(), before);
    if (!parsed.success) return { kind: "invalid" as const, state: { errors: fieldErrors(parsed.error), values } };

    const [clash] = await tx
      .select({ id: registrations.id })
      .from(registrations)
      .where(
        and(
          eq(registrations.orgId, org.id),
          eq(registrations.role, parsed.data.role),
          id ? ne(registrations.id, id) : undefined,
        ),
      )
      .limit(1);
    if (clash) {
      return {
        kind: "invalid" as const,
        state: {
          errors: { role: [`You already track a ${parsed.data.role} registration. Edit that one instead.`] },
          values,
        },
      };
    }

    if (!id) {
      const [created] = await tx.insert(registrations).values({ ...parsed.data, orgId: org.id }).returning();
      await recordActivity(tx, { orgId: org.id, actorId: user.id, area: "registration", subjectId: created.id, summary: `added ${describe.registration(created)}` });
      return { kind: "saved" as const };
    }
    if (!before) return { kind: "not_found" as const };

    await tx.update(registrations).set(parsed.data).where(eq(registrations.id, id));
    const summary = editSummary(describe.registration(parsed.data), changedFields(before, parsed.data, FIELD_LABELS.registration));
    if (summary) await recordActivity(tx, { orgId: org.id, actorId: user.id, area: "registration", subjectId: id, summary });
    return { kind: "saved" as const };
  });

  if (outcome.kind === "not_found") return { message: "Registration not found." };
  if (outcome.kind === "invalid") return outcome.state;

  revalidatePath("/", "layout");
  redirect("/registrations");
}

export async function deleteRegistration(id: string): Promise<void> {
  const { user, org } = await requireActiveOrg();
  if (typeof id === "string" && isUuid(id)) {
    await db.transaction(async (tx) => {
      const [gone] = await tx
        .delete(registrations)
        .where(and(eq(registrations.id, id), eq(registrations.orgId, org.id)))
        .returning();
      if (gone) {
        await recordActivity(tx, { orgId: org.id, actorId: user.id, area: "registration", subjectId: id, summary: `deleted ${describe.registration(gone)}` });
      }
    });
  }
  revalidatePath("/", "layout");
  redirect("/registrations");
}

/**
 * Saves the answers to the registration check. The organisation's type lives in
 * Settings, so a different answer changes it there, which only an owner or
 * admin may do.
 */
export async function saveRegistrationCheck(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, org, role } = await requireActiveOrg();
  const values = formValues(formData);
  const ticked = formData.getAll("purposes");
  const parsed = checkSchema.safeParse({
    kind: formData.get("kind"),
    staff: formData.get("staff"),
    turnover: formData.get("turnover"),
    role: formData.get("role"),
    purposes: ticked.length === 1 && ticked[0] === "none" ? [] : ticked,
  });
  const errors = parsed.success ? {} : fieldErrors(parsed.error);
  if (ticked.length === 0) errors.purposes = [NO_PURPOSE_TICKED];
  if (!parsed.success || ticked.length === 0) return { errors, message: Object.values(errors).flat()[0], values };
  const { kind, ...answers } = parsed.data;

  const refused = await db.transaction(async (tx) => {
    const [before] = await tx.select().from(organizations).where(eq(organizations.id, org.id)).for("update");
    // Deleting the organisation erases its check under this same lock; a save queued behind it mustn't put one back.
    if (!before || before.deletedAt) return "This organisation has been deleted.";
    if (kind !== before.kind && role === "member") {
      return `Settings has your organisation as “${ORG_KINDS[before.kind as OrgKind]}”. Ask an owner or admin to change that first.`;
    }
    const checkedOn = todayInKenya();
    await tx
      .update(organizations)
      .set({ kind, registrationCheck: answers, registrationCheckedOn: checkedOn })
      .where(eq(organizations.id, org.id));
    const found = { required: "has to register", odpc_expects: "the ODPC expects it to register", exempt: "probably exempt" };
    await recordActivity(tx, { orgId: org.id, actorId: user.id, area: "registration", summary: `saved the registration check (${found[checkRegistration({ ...answers, kind }).outcome]})` });
    const settings = editSummary("the organisation's settings", changedFields(before, { kind }, FIELD_LABELS.organization));
    if (settings) await recordActivity(tx, { orgId: org.id, actorId: user.id, area: "organization", subjectId: org.id, summary: settings });
    return null;
  });
  if (refused) return { message: refused, values };

  revalidatePath("/", "layout");
  redirect("/registrations");
}
