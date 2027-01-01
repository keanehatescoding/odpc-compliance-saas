"use client";

import { useActionState } from "react";
import { saveSubProcessor } from "@/app/actions/processors";
import { SubmitButton } from "@/components/submit-button";
import { Card, CheckboxField, FormMessage, TextArea, TextField } from "@/components/ui";
import type { SubProcessor } from "@/db/schema";

export function SubProcessorForm({
  processor,
  sub,
  today,
}: {
  processor: { id: string; name: string };
  sub?: SubProcessor;
  today: string;
}) {
  const [state, action] = useActionState(saveSubProcessor.bind(null, processor.id), undefined);
  // Asked only once the server has seen details change under an authorisation that stays.
  const stillCovered = state?.errors?.stillCovered?.[0];
  const askStillCovered = Boolean(stillCovered) || state?.values?.stillCovered === "on";
  const f = { errors: state?.errors, values: state?.values };

  return (
    <form action={action} className="max-w-3xl space-y-6">
      {sub && <input type="hidden" name="id" value={sub.id} />}
      {sub && <input type="hidden" name="updatedAt" value={sub.updatedAt.toISOString()} />}
      <FormMessage message={state?.message} />
      {state?.errors && <FormMessage message="Some fields need attention. See the messages below." />}

      <Card className="space-y-5">
        <h2 className="font-semibold">The sub-processor</h2>
        <TextField name="name" label="Name" placeholder="e.g. Their cloud host or email service" initial={sub?.name} {...f} />
        <TextArea
          name="service"
          label={`What they do for ${processor.name}`}
          rows={3}
          hint="The service, and which of your personal data it involves."
          initial={sub?.service}
          {...f}
        />
        <TextField name="location" label="Where they hold the data" placeholder="e.g. Kenya; Ireland" initial={sub?.location} {...f} />
        <CheckboxField
          name="outsideKenya"
          label="They hold or can reach the data from outside Kenya"
          hint="That makes it a transfer outside Kenya, which the activity's RoPA entry should record with its safeguards."
          initial={sub?.outsideKenya}
          values={f.values}
        />
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold">Authorisation and contract</h2>
        {askStillCovered && (
          <div className="space-y-3 rounded-md border border-amber-300 bg-amber-50 p-3">
            {stillCovered && <p className="text-sm text-stone-800">{stillCovered}</p>}
            <CheckboxField
              name="stillCovered"
              label="What's recorded below also covers the new details"
              hint="For a correction, or a change it already allowed. Otherwise, change or clear what no longer applies. For a different supplier, add a new sub-processor instead."
              values={f.values}
            />
          </div>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="authorisedOn"
            label="You authorised them on"
            type="date"
            max={today}
            hint="The date of your contract if it names them. Leave blank if you haven't agreed."
            initial={sub?.authorisedOn ?? ""}
            {...f}
          />
          <TextField
            name="authorisationRef"
            label="Where the authorisation is kept"
            placeholder="e.g. Schedule 2 of the contract; email of 4 March"
            initial={sub?.authorisationRef}
            {...f}
          />
        </div>
        <CheckboxField
          name="sameTerms"
          label={`${processor.name} has confirmed that their contract with them has the same terms as yours`}
          hint="Regulation 25 asks for the same particulars: processing details, instructions, confidentiality, security, deletion or return, and audits."
          initial={sub?.sameTerms}
          values={f.values}
        />
        <TextArea name="notes" label="Notes" rows={3} initial={sub?.notes} {...f} />
      </Card>

      <SubmitButton>{sub ? "Save changes" : "Add sub-processor"}</SubmitButton>
    </form>
  );
}
