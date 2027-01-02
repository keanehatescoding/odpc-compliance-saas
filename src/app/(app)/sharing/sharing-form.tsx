"use client";

import { useActionState } from "react";
import { saveSharing } from "@/app/actions/sharing";
import { SubmitButton } from "@/components/submit-button";
import { Card, CheckboxField, FormMessage, SelectField, TextArea, TextField } from "@/components/ui";
import type { SharingRecord } from "@/db/schema";
import { SHARING_DIRECTIONS, SHARING_FREQUENCIES } from "@/lib/sharing";

export function SharingForm({
  sharing,
  activities,
  activityId,
}: {
  sharing?: SharingRecord;
  activities: { id: string; name: string }[];
  /** The activity to start a new record on. */
  activityId?: string;
}) {
  const [state, action] = useActionState(saveSharing, undefined);
  const f = { errors: state?.errors, values: state?.values };

  return (
    <form action={action} className="max-w-3xl space-y-6">
      {sharing && <input type="hidden" name="id" value={sharing.id} />}
      <FormMessage message={state?.message} />
      {state?.errors && <FormMessage message="Some fields need attention. See the messages below." />}

      <Card className="space-y-5">
        <h2 className="font-semibold">Who you share with</h2>
        <TextField
          name="recipient"
          label="Organisation"
          placeholder="e.g. County sports association"
          hint="One record for each. If someone asks for their own data, log it under Data subject requests instead."
          initial={sharing?.recipient}
          {...f}
        />
        <SelectField
          name="activityId"
          label="Processing activity"
          options={Object.fromEntries(activities.map((a) => [a.id, a.name]))}
          placeholder="Choose an activity"
          hint="The activity in your Records of processing that the data belongs to."
          initial={sharing ? (sharing.activityId ?? "") : (activityId ?? "")}
          {...f}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField name="direction" label="Which way the data goes" options={SHARING_DIRECTIONS} initial={sharing?.direction ?? "give"} {...f} />
          <SelectField name="frequency" label="How often" options={SHARING_FREQUENCIES} initial={sharing?.frequency ?? "routine"} {...f} />
        </div>
        <CheckboxField
          name="outsideKenya"
          label="They are outside Kenya"
          hint="If you give them data, that makes it a transfer outside Kenya, which needs its own record."
          initial={sharing?.outsideKenya}
          values={f.values}
        />
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold">What is shared and why</h2>
        <TextArea
          name="dataShared"
          label="What personal data is shared"
          rows={2}
          placeholder="e.g. Names, dates of birth and classes of pupils entered for the games."
          hint="Only what the purpose needs."
          initial={sharing?.dataShared}
          {...f}
        />
        <TextArea
          name="purpose"
          label="What the data is for"
          rows={2}
          placeholder="e.g. Checking that players are the right age and go to the school they play for."
          initial={sharing?.purpose}
          {...f}
        />
        <TextField
          name="retention"
          label="How long it is kept"
          placeholder="e.g. Until the end of the season, then deleted"
          hint="By whoever receives it."
          initial={sharing?.retention}
          {...f}
        />
        <TextArea
          name="safeguards"
          label="How it is protected"
          rows={3}
          placeholder="e.g. Sent as a password-protected file to one named officer. They sent us their data protection policy and ODPC certificate."
          hint="By whoever receives it, with the proof you have seen or given."
          initial={sharing?.safeguards}
          {...f}
        />
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold">What it rests on</h2>
        <TextField
          name="legalDuty"
          label="The law that requires it, if one does"
          placeholder="e.g. Income Tax Act (PAYE)"
          hint="Leave blank unless a law or a court order says you must share the data. Kinga then won't ask for an agreement or a request."
          initial={sharing?.legalDuty}
          {...f}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="agreementSignedOn"
            label="Agreement signed on"
            type="date"
            hint="Routine sharing needs one before it starts."
            initial={sharing?.agreementSignedOn ?? ""}
            {...f}
          />
          <TextField name="agreementRef" label="Where the agreement is kept" initial={sharing?.agreementRef} {...f} />
          <TextField
            name="requestedOn"
            label="Written request dated"
            type="date"
            hint="Theirs to you, or yours to them. A one-off needs one."
            initial={sharing?.requestedOn ?? ""}
            {...f}
          />
          <TextField name="requestRef" label="Where the request is kept" initial={sharing?.requestRef} {...f} />
        </div>
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold">Dates</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="startedOn"
            label="Sharing starts on"
            type="date"
            hint="Or the day it started. For a one-off, the day it was shared."
            initial={sharing?.startedOn ?? ""}
            {...f}
          />
          <TextField
            name="reviewOn"
            label="Review on"
            type="date"
            hint="A year from now is usual for routine sharing."
            initial={sharing?.reviewOn ?? ""}
            {...f}
          />
        </div>
        <TextArea name="notes" label="Notes" rows={3} initial={sharing?.notes} {...f} />
      </Card>

      <SubmitButton>{sharing ? "Save changes" : "Add data sharing"}</SubmitButton>
    </form>
  );
}
