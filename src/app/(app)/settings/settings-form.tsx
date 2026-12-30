"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { updateOrganization } from "@/app/actions/settings";
import { ParticularsPrompt } from "@/components/particulars-prompt";
import { ProtectionFormActions } from "@/components/protection-form-actions";
import { SubmitButton } from "@/components/submit-button";
import { Card, FormMessage, SelectField, TextArea, TextField } from "@/components/ui";
import type { Organization } from "@/db/schema";
import { ORG_SIZES, SECTORS } from "@/lib/dpa";
import { DPO_CHECKLIST, dpoIssues, dpoTodo } from "@/lib/dpo";

/** The organisation's settings, with its data protection officer and what that record still needs; read-only for members. */
export function SettingsForm({ org, canEdit, ownerEmails }: { org: Organization; canEdit: boolean; ownerEmails: string[] }) {
  const [state, action] = useActionState(updateOrganization, undefined);
  const f = { errors: state?.errors, values: state?.values };
  const issues = dpoIssues(org);
  const [dpo, setDpo] = useState(org.dpoDesignated === null ? "" : org.dpoDesignated ? "yes" : "no");
  // Hidden fields still submit, so details already saved are kept, and one with an error is always shown.
  const showDpo = dpo === "yes" || Object.keys(state?.errors ?? {}).some((k) => k.startsWith("dpo"));
  return (
      <form action={action} className="space-y-6">
        <FormMessage message={state?.message} tone={state?.message === "Saved." ? "success" : "error"} />
        {state?.particulars && <ParticularsPrompt change={state.particulars} />}
        {!canEdit && <p className="rounded-md bg-stone-100 px-3 py-2 text-sm text-stone-700">Only owners and admins can change these settings.</p>}
        <fieldset disabled={!canEdit} className="min-w-0 space-y-6">
          <Card id="organisation" className="scroll-mt-6 space-y-5">
          <div>
            <h2 className="font-semibold">Organisation</h2>
            <p className="mt-1 text-sm text-stone-600">Your sector and size are used to suggest templates and work out fees.</p>
          </div>
          <TextField name="name" label="Organisation name" initial={org.name} {...f} />
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField name="sector" label="Sector" options={SECTORS} initial={org.sector} {...f} />
            <SelectField name="size" label="Size" options={ORG_SIZES} initial={org.size} {...f} />
          </div>
          <TextField name="kraPin" label="KRA PIN" placeholder="P051234567X" initial={org.kraPin ?? ""} {...f} />
          </Card>
          <Card id="reminders" className="scroll-mt-6 space-y-5">
          <div>
            <h2 className="font-semibold">Renewal reminders</h2>
            <p className="mt-1 text-sm text-stone-600">Choose who hears from Kinga before a certificate expires.</p>
          </div>
          <TextField
            name="reminderEmail"
            label="Send reminders to"
            placeholder={ownerEmails.join(", ")}
            hint="Separate addresses with commas. Leave blank to send to all account owners."
            initial={org.reminderEmail ?? ""}
            {...f}
          />
          </Card>
          <Card id="privacy" className="scroll-mt-6 space-y-5">
            <div>
              <h2 className="font-semibold">Privacy contact</h2>
              <p className="mt-1 text-sm text-stone-600">
                How people reach you about their personal data. These go in your <Link href="/ropa/notice" className="underline">privacy notice</Link>.
              </p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="privacyContact" label="Contact person or role" placeholder="Data Protection Officer" initial={org.privacyContact ?? ""} {...f} />
              <TextField name="privacyEmail" label="Email" type="email" placeholder="privacy@example.co.ke" initial={org.privacyEmail ?? ""} {...f} />
            </div>
            <TextField name="privacyPhone" label="Phone" placeholder="+254 700 000 000" initial={org.privacyPhone ?? ""} {...f} />
            <TextArea name="address" label="Physical or postal address" initial={org.address ?? ""} {...f} />
          </Card>
          <Card id="dpo" className="scroll-mt-6 space-y-5">
            <div>
              <h2 className="font-semibold">Data protection officer</h2>
              <p className="mt-1 text-sm text-stone-600">
                Section 24 of the Act lets you designate one. If you do, their contact details go on your website and in your privacy notice, and are sent to
                the Data Commissioner.
              </p>
            </div>
            {issues.length > 0 && (
              <ul className="list-disc space-y-1 rounded-md bg-amber-50 py-2 pr-3 pl-7 text-sm text-amber-900">
                {issues.map((i) => (
                  <li key={i.kind}>{dpoTodo(i)}.</li>
                ))}
              </ul>
            )}
            <div onChange={(e) => setDpo((e.target as unknown as HTMLSelectElement).value)}>
            <SelectField
              name="dpoDesignated"
              label="Do you have a data protection officer?"
              options={{ yes: "Yes", no: "No" }}
              placeholder="Not answered yet"
              initial={org.dpoDesignated === null ? "" : org.dpoDesignated ? "yes" : "no"}
              {...f}
            />
            </div>
            <div hidden={!showDpo} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="dpoName" label="Name" hint="A person, or the firm you appoint." initial={org.dpoName ?? ""} {...f} />
              <TextField name="dpoEmail" label="Email" type="email" placeholder="dpo@example.co.ke" initial={org.dpoEmail ?? ""} {...f} />
            </div>
            <TextField name="dpoPhone" label="Phone" initial={org.dpoPhone ?? ""} {...f} />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="dpoAppointedOn" label="Appointed on" type="date" initial={org.dpoAppointedOn ?? ""} {...f} />
              <TextField
                name="dpoNotifiedOn"
                label="Details sent to the Data Commissioner on"
                type="date"
                hint="Update this each time you send new details."
                initial={org.dpoNotifiedOn ?? ""}
                {...f}
              />
            </div>
            </div>
            <details className="text-sm text-stone-700">
              <summary className="min-h-11 cursor-pointer py-3 font-medium text-stone-800">What section 24 asks of a data protection officer</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {DPO_CHECKLIST.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </details>
          </Card>
        </fieldset>
        {canEdit && (
          <ProtectionFormActions state={state}>
            <p className="text-xs text-stone-600 sm:text-sm">Your password is saved separately, below.</p>
            <SubmitButton>Save settings</SubmitButton>
          </ProtectionFormActions>
        )}
      </form>
  );
}
