"use client";

import { useActionState } from "react";
import { saveTransfer } from "@/app/actions/transfer";
import { SubmitButton } from "@/components/submit-button";
import { Card, CheckboxField, FormMessage, SelectField, TextArea, TextField } from "@/components/ui";
import type { Transfer } from "@/db/schema";
import { CLOUD_CHECKS, TRANSFER_BASES } from "@/lib/transfer";

export function TransferForm({
  transfer,
  activities,
  activity,
}: {
  transfer?: Transfer;
  activities: { id: string; name: string }[];
  /** The activity to start a new transfer on, with the countries its RoPA entry names. */
  activity?: { id: string; countries: string };
}) {
  const [state, action] = useActionState(saveTransfer, undefined);
  const f = { errors: state?.errors, values: state?.values };

  return (
    <form action={action} className="max-w-3xl space-y-6">
      {transfer && <input type="hidden" name="id" value={transfer.id} />}
      <FormMessage message={state?.message} />
      {state?.errors && <FormMessage message="Some fields need attention. See the messages below." />}

      <Card className="space-y-5">
        <h2 className="font-semibold">Where the data goes</h2>
        <SelectField
          name="activityId"
          label="Processing activity"
          options={Object.fromEntries(activities.map((a) => [a.id, a.name]))}
          placeholder="Choose an activity"
          hint="From your Records of processing. Its entry should say data is transferred outside Kenya."
          initial={transfer ? (transfer.activityId ?? "") : (activity?.id ?? "")}
          {...f}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="recipient"
            label="Who receives it"
            placeholder="e.g. Mailchimp (Intuit Inc.)"
            hint="A supplier, a parent company, a partner. One record for each."
            initial={transfer?.recipient}
            {...f}
          />
          <TextField
            name="countries"
            label="Countries"
            placeholder="e.g. United States"
            hint="Where they store it, and where their staff reach it from."
            initial={transfer?.countries ?? activity?.countries}
            {...f}
          />
        </div>
        <TextArea
          name="dataSent"
          label="What personal data is sent"
          rows={2}
          placeholder="e.g. Parents' names, email addresses and which class their child is in."
          hint="Only what the recipient needs."
          initial={transfer?.dataSent}
          {...f}
        />
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold">What makes it lawful</h2>
        <SelectField
          name="basis"
          label="What the transfer relies on"
          options={TRANSFER_BASES}
          hint="Section 48 of the Act. Consent is for when none of the others applies, and people must be told the risks first."
          initial={transfer?.basis ?? "pending"}
          {...f}
        />
        <TextArea
          name="basisDetail"
          label="What that rests on"
          rows={4}
          placeholder="e.g. The supplier's data processing addendum, signed 3 March 2026, with standard contractual clauses: it uses the data only on our instructions, encrypts it, names its sub-processors and tells us of a breach within 48 hours."
          hint="The country's law and how you checked it, the clauses that bind the recipient, the reason the transfer is necessary, or how people are asked to consent."
          initial={transfer?.basisDetail}
          {...f}
        />
        <TextArea
          name="subjectConsent"
          label="Consent for sensitive personal data"
          rows={2}
          placeholder="e.g. The admission form asks parents to agree to health records being stored on the system's servers in Ireland."
          hint="Section 49 lets sensitive data, such as health or biometric details, leave Kenya only with the person's consent. Leave blank if none is sent."
          initial={transfer?.subjectConsent}
          {...f}
        />
        <TextField
          name="evidence"
          label="Where the proof is kept"
          placeholder="e.g. Contracts folder on the shared drive, “Mailchimp DPA 2026.pdf”"
          hint="The signed agreement or whatever else shows the basis holds. The Data Commissioner can ask to see it."
          initial={transfer?.evidence}
          {...f}
        />
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold">After it arrives</h2>
        <TextArea
          name="onwardTerms"
          label="Passing the data on to another country"
          rows={3}
          placeholder="e.g. Clause 9 of the agreement: no transfer to another country or supplier without our written authorisation, and the same terms bind anyone we agree to."
          hint="Regulation 47 makes it a condition of every transfer that the recipient doesn't do this without your authorisation. Say where that's agreed, and anyone you have authorised."
          initial={transfer?.onwardTerms}
          {...f}
        />
        <CheckboxField
          name="cloudProvider"
          label="It's a cloud provider"
          hint="Email, file storage, backups or software that keeps the data on its own servers."
          initial={transfer?.cloudProvider}
          {...f}
        />
        <TextArea
          name="cloudChecks"
          label="What you checked about the cloud provider"
          rows={3}
          placeholder="e.g. Two-step sign-in is on for every account. Files are encrypted in storage. We keep a weekly copy offline."
          hint="Optional. Leave blank if it isn't one."
          initial={transfer?.cloudChecks}
          {...f}
        />
        <details className="text-sm text-stone-700">
          <summary className="cursor-pointer font-medium">What the ODPC suggests checking</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {CLOUD_CHECKS.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </details>
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold">Transfer impact assessment</h2>
        <p className="text-sm text-stone-700">
          Optional. The ODPC&apos;s guidance suggests one where it applies, above all when the country&apos;s law is weaker than Kenya&apos;s.
        </p>
        <TextField name="impactAssessedOn" label="Assessed on" type="date" initial={transfer?.impactAssessedOn ?? ""} {...f} />
        <TextArea
          name="impactFindings"
          label="What you found"
          rows={4}
          placeholder="e.g. Ireland applies the GDPR and has an independent regulator. The supplier encrypts the data and limits who can open it. Remaining risk: low."
          hint="The law there, including who can demand the data, and the organisational and technical measures that protect it."
          initial={transfer?.impactFindings}
          {...f}
        />
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold">Dates</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="startedOn" label="Transfers began on" type="date" initial={transfer?.startedOn ?? ""} {...f} />
          <TextField
            name="reviewOn"
            label="Review on"
            type="date"
            hint="A year from now is usual, or sooner if the supplier or its terms change."
            initial={transfer?.reviewOn ?? ""}
            {...f}
          />
        </div>
        <TextArea name="notes" label="Notes" rows={3} initial={transfer?.notes} {...f} />
      </Card>

      <SubmitButton>{transfer ? "Save changes" : "Add transfer"}</SubmitButton>
    </form>
  );
}
