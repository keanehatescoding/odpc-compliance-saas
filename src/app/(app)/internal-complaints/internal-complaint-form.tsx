"use client";

import { useActionState } from "react";
import { saveInternalComplaint } from "@/app/actions/internal-complaints";
import { SubmitButton } from "@/components/submit-button";
import { Card, CheckboxField, FormMessage, SelectField, TextArea, TextField } from "@/components/ui";
import type { InternalComplaint } from "@/db/schema";
import { INTERNAL_COMPLAINT_KINDS } from "@/lib/internal-complaint";

export function InternalComplaintForm({
  complaint,
  activities,
  receivedOn,
}: {
  complaint?: InternalComplaint;
  activities: { id: string; name: string }[];
  /** The date a new complaint starts on. */
  receivedOn?: string;
}) {
  const [state, action] = useActionState(saveInternalComplaint, undefined);
  const f = { errors: state?.errors, values: state?.values };

  return (
    <form action={action} className="max-w-3xl space-y-6">
      {complaint && <input type="hidden" name="id" value={complaint.id} />}
      {complaint && <input type="hidden" name="updatedAt" value={complaint.updatedAt.toISOString()} />}
      <FormMessage message={state?.message} />
      {state?.errors && <FormMessage message="Some fields need attention. See the messages below." />}

      <Card className="space-y-5">
        <h2 className="font-semibold">The complaint</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="receivedOn"
            label="Received on"
            type="date"
            hint="The day it reached anyone who works for you."
            initial={complaint ? complaint.receivedOn : receivedOn}
            {...f}
          />
          <SelectField name="kind" label="What it's about" options={INTERNAL_COMPLAINT_KINDS} placeholder="Choose one" initial={complaint?.kind} {...f} />
        </div>
        <TextArea
          name="summary"
          label="What they say happened"
          rows={3}
          placeholder="e.g. A class list with phone numbers was put up on the notice board."
          hint="Leave names out. The list of complaints shows the start of this to your whole team."
          initial={complaint?.summary}
          {...f}
        />
        <SelectField
          name="activityId"
          label="Processing activity, if you know it"
          options={{ "": "Not linked", ...Object.fromEntries(activities.map((a) => [a.id, a.name])) }}
          initial={complaint?.activityId ?? ""}
          {...f}
        />
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold">Who complained</h2>
        <TextField
          name="complainant"
          label="Name and how to reach them"
          hint="Kept on this page only. It isn't put in the activity history or the compliance report."
          initial={complaint?.complainant}
          {...f}
        />
        <CheckboxField
          name="onBehalf"
          label="They are complaining for someone else"
          hint="Such as a relative or a lawyer. A parent complaining about their own child's data counts too."
          initial={complaint?.onBehalf}
          values={f.values}
        />
        <TextField
          name="authorityProof"
          label="How you checked they may act for that person"
          placeholder="e.g. Signed letter and a copy of their ID, seen on 3 January"
          hint="Only needed if you ticked the box."
          initial={complaint?.authorityProof}
          {...f}
        />
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold">What you did</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="handledBy" label="Who is dealing with it" placeholder="e.g. The data protection officer" initial={complaint?.handledBy} {...f} />
          <TextField
            name="replyBy"
            label="Aim to reply by"
            type="date"
            hint="The law sets no deadline. Use the one in your policy, if it has one."
            initial={complaint?.replyBy ?? ""}
            {...f}
          />
        </div>
        <TextArea
          name="actionTaken"
          label="What you found and did"
          rows={4}
          placeholder="e.g. Took the list down the same day and apologised. Class teachers were reminded not to display contact details."
          initial={complaint?.actionTaken}
          {...f}
        />
        <TextField
          name="repliedOn"
          label="Replied on"
          type="date"
          hint="The day you told them what you found and did. Leave it blank until then."
          initial={complaint?.repliedOn ?? ""}
          {...f}
        />
        <CheckboxField
          name="toldOfOdpc"
          label="We told them they can complain to the Data Commissioner"
          hint="They can do that at any time, whatever you decide."
          initial={complaint?.toldOfOdpc}
          values={f.values}
        />
        <TextArea name="notes" label="Notes" rows={3} hint="Where the letters or emails are filed, for example." initial={complaint?.notes} {...f} />
      </Card>

      <SubmitButton>{complaint ? "Save changes" : "Log complaint"}</SubmitButton>
    </form>
  );
}
