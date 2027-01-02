"use client";

import { useActionState, useState } from "react";
import { saveComplaint } from "@/app/actions/complaints";
import { SubmitButton } from "@/components/submit-button";
import { Card, FormMessage, SelectField, TextArea, TextField } from "@/components/ui";
import type { Complaint } from "@/db/schema";
import { COMPLAINT_KIND_LABELS, COMPLAINT_KINDS } from "@/lib/complaint";

export function ComplaintForm({ complaint, defaults }: { complaint?: Complaint; defaults?: { receivedOn: string } }) {
  const [state, action] = useActionState(saveComplaint, undefined);
  const f = { errors: state?.errors, values: state?.values };
  // The date input doesn't emit a change when the same date is confirmed, so
  // the explicit "keep this deadline" choice and any date edit both mark it
  // as intended. The value is echoed back on a failed submit, so it survives.
  const [dueOnEdited, setDueOnEdited] = useState(state?.values?.dueOnEdited === "1");

  return (
    <form action={action} className="max-w-3xl space-y-6">
      {complaint && <input type="hidden" name="id" value={complaint.id} />}
      {complaint && <input type="hidden" name="updatedAt" value={complaint.updatedAt.toISOString()} />}
      <FormMessage message={state?.message} />
      {state?.errors && <FormMessage message="Some fields need attention. See the messages below." />}

      <Card className="space-y-5">
        <h2 className="font-semibold">What the ODPC sent</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField name="kind" label="What it is" options={COMPLAINT_KIND_LABELS} placeholder="Choose one" initial={complaint?.kind} {...f} />
          <TextField
            name="reference"
            label="ODPC reference"
            placeholder="e.g. ODPC/CONF/1/5 VOL 1 (123)"
            hint="From the top of the letter. Quote it in your reply."
            initial={complaint?.reference}
            {...f}
          />
          <TextField
            name="receivedOn"
            label="Received on"
            type="date"
            hint="The day the letter or email reached you."
            initial={complaint ? complaint.receivedOn : defaults?.receivedOn}
            {...f}
          />
          <TextField
            name="dueOn"
            label="Act by"
            type="date"
            hint={`The date the letter gives. For a complaint, leave it empty to use ${COMPLAINT_KINDS.complaint.days} days from the day you received it${complaint ? "; a date counted that way follows the received date if you correct it" : ""}.`}
            initial={complaint?.dueOn}
            {...f}
            onChange={() => setDueOnEdited(true)}
          />
        </div>
        {complaint && (
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              name="dueOnEdited"
              value="1"
              checked={dueOnEdited}
              onChange={(e) => setDueOnEdited(e.target.checked)}
              className="mt-0.5 size-4 accent-brand-600"
            />
            <span>
              <span className="font-medium text-stone-800">Keep this deadline as entered</span>
              <span className="block text-xs text-stone-500">
                Tick this if the date came from the ODPC&apos;s letter. Correcting the received date won&apos;t move it, and it
                is still checked to be on or after the received date.
              </span>
            </span>
          </label>
        )}
        <TextArea
          name="summary"
          label="What it is about"
          rows={4}
          hint="What the complainant says you did, or what the notice tells you to do, and which records it concerns."
          initial={complaint?.summary}
          {...f}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="complainant"
            label="Who complained (if the ODPC says)"
            hint="Kept on this page only. It isn't put in emails, the activity history or the compliance report."
            initial={complaint?.complainant}
            {...f}
          />
          <TextField
            name="handledBy"
            label="Who is dealing with it"
            placeholder="e.g. The data protection officer, your advocate"
            initial={complaint?.handledBy}
            {...f}
          />
        </div>
      </Card>

      {complaint && (
        <>
          <Card className="space-y-5">
            <h2 className="font-semibold">Your response</h2>
            <TextField
              name="respondedOn"
              label="Responded, complied or paid on"
              type="date"
              hint="The day your reply reached the ODPC. Keep proof that it was delivered."
              initial={complaint.respondedOn ?? ""}
              {...f}
            />
            <TextArea
              name="response"
              label="What you sent or did"
              rows={4}
              hint="A summary, and where the reply and its attachments are filed."
              initial={complaint.response}
              {...f}
            />
          </Card>

          {complaint.kind === "enforcement_notice" && (
            <Card className="space-y-5">
              <h2 className="font-semibold">Asking for a review</h2>
              <TextField
                name="reviewAppliedOn"
                label="Asked the ODPC to review the notice on"
                type="date"
                hint="Leave this blank if you haven't. The form is DPC 6, and it has to go in before the notice's period ends."
                initial={complaint.reviewAppliedOn ?? ""}
                {...f}
              />
              <TextArea
                name="reviewOutcome"
                label="What the ODPC said about the review"
                rows={3}
                hint="If you have more to do, change “Act by” above to the new deadline and clear “Responded, complied or paid on”, so Kinga reminds you again. Keep the old date and what you did under “What you sent or did”. If the notice was closed, move its outcome there too, then clear “Closed on” and “Outcome”."
                initial={complaint.reviewOutcome}
                {...f}
              />
            </Card>
          )}

          <Card className="space-y-5">
            <h2 className="font-semibold">How it ended</h2>
            <TextField
              name="closedOn"
              label="Closed on"
              type="date"
              hint="The date of the ODPC's decision, a settlement with the complainant, or the withdrawal."
              initial={complaint.closedOn ?? ""}
              {...f}
            />
            <TextArea
              name="outcome"
              label="Outcome"
              rows={4}
              hint="What the ODPC decided or what was agreed, anything you were ordered to do or pay, and whether you have done it."
              initial={complaint.outcome}
              {...f}
            />
          </Card>
        </>
      )}

      <SubmitButton>{complaint ? "Save changes" : "Log it"}</SubmitButton>
    </form>
  );
}
