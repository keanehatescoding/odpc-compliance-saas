"use server";

import { uploadCertificate } from "./certificates";
import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { registrations } from "@/db/schema";
import { changedFields, describe, editSummary, FIELD_LABELS, recordActivity } from "@/lib/activity";
import { todayInKenya } from "@/lib/dates";
import { fieldErrors, formValues, type FormState } from "@/lib/forms";
import { parseRegistrationForm } from "@/lib/registration-form";
import { requireActiveOrg } from "@/lib/session";
import { isUuid } from "@/lib/uuid";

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
      return { kind: "created" as const, id: created.id };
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
  if (outcome.kind === "created") {
    const file = formData.get("certificate");
    if (file instanceof File && (file.name || file.size)) {
      const result = await uploadCertificate(outcome.id, { ok: false, message: "" }, formData);
      if (!result.ok) {
        redirect(`/registrations/${outcome.id}?upload=failed#certificates`);
      }
    }
    redirect(`/registrations/${outcome.id}#certificates`);
  }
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
