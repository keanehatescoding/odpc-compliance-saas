"use client";

import { useActionState } from "react";
import { savePolicy } from "@/app/actions/policies";
import { SubmitButton } from "@/components/submit-button";
import { Card, FormMessage, SelectField, TextArea, TextField } from "@/components/ui";
import type { Policy } from "@/db/schema";
import { POLICY_KINDS, POLICY_TOPIC_KEYS, POLICY_TOPICS, type PolicyKind } from "@/lib/policy";

export function PolicyForm({
  policy,
  kind,
  today,
}: {
  policy?: Policy;
  /** The kind to start a new record on. */
  kind?: PolicyKind;
  today: string;
}) {
  const [state, action] = useActionState(savePolicy, undefined);
  const topics = new Set<string>(state?.values ? [state.values.topics ?? []].flat() : (policy?.topics ?? []));
  const f = { errors: state?.errors, values: state?.values };

  return (
    <form action={action} className="group max-w-3xl space-y-6">
      {policy && <input type="hidden" name="id" value={policy.id} />}
      <FormMessage message={state?.message} />
      {state?.errors && <FormMessage message="Some fields need attention. See the messages below." />}

      <Card className="space-y-5">
        <h2 className="font-semibold">The document</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField
            name="kind"
            label="Kind of document"
            options={POLICY_KINDS}
            placeholder="Choose one"
            initial={policy?.kind ?? kind}
            {...f}
          />
          <TextField name="version" label="Version" placeholder="e.g. 2.1" initial={policy?.version} {...f} />
        </div>
        <TextField
          name="title"
          label="Title"
          placeholder="e.g. Data Protection Policy; CCTV Policy; Staff Privacy Procedure"
          hint="As it appears on the document."
          initial={policy?.title ?? (kind && kind !== "other" ? POLICY_KINDS[kind] : undefined)}
          {...f}
        />
        <TextArea
          name="location"
          label="Where it is kept"
          rows={2}
          placeholder="e.g. Shared drive, Policies folder; staff handbook, section 6; published on the website"
          hint="Kinga records where the document is and doesn't hold it."
          initial={policy?.location}
          {...f}
        />
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold">Approval and review</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="owner"
            label="Who is responsible for it"
            placeholder="e.g. The data protection officer"
            initial={policy?.owner}
            {...f}
          />
          <TextField
            name="approvedBy"
            label="Approved by"
            placeholder="e.g. The board of management"
            initial={policy?.approvedBy}
            {...f}
          />
          <TextField
            name="approvedOn"
            label="Approved on"
            type="date"
            max={today}
            hint="Leave blank while it is still a draft."
            initial={policy?.approvedOn ?? ""}
            {...f}
          />
          <TextField
            name="reviewOn"
            label="Review it on"
            type="date"
            hint="A year after approval is common. Review sooner if what you do with personal data changes."
            initial={policy?.reviewOn ?? ""}
            {...f}
          />
        </div>
      </Card>

      <Card className="hidden space-y-4 group-has-[option[value='data\_protection']:checked]:block">
        <fieldset>
          <legend className="font-semibold">What it covers</legend>
          <p className="mt-1 text-sm text-stone-600">
            From regulation 23 and the ODPC&apos;s 2026 guidance on data protection policies. Tick what the document says something about.
          </p>
          <div className="mt-3 space-y-2">
            {POLICY_TOPIC_KEYS.map((k) => (
              <label key={k} className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="topics" value={k} defaultChecked={topics.has(k)} className="mt-0.5 size-4 accent-brand-600" />
                <span>{POLICY_TOPICS[k]}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold">Publishing it</h2>
        <p className="text-sm text-stone-700">
          Regulation 23 says a data protection policy is published. Other documents, such as a breach response plan, can stay inside the organisation.
        </p>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="publishedOn"
            label="Published on"
            type="date"
            max={today}
            hint="The day this version came out."
            initial={policy?.publishedOn ?? ""}
            {...f}
          />
          <TextField
            name="publishedAt"
            label="Where"
            placeholder="e.g. Our website, under Privacy; the notice board at reception"
            initial={policy?.publishedAt}
            {...f}
          />
        </div>
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold">Telling staff</h2>
        <TextArea
          name="communicated"
          label="How staff were told about it"
          rows={2}
          placeholder="e.g. Covered at the January staff meeting; signed for in each contract; emailed to all staff"
          initial={policy?.communicated}
          {...f}
        />
        <TextArea name="notes" label="Notes" rows={3} initial={policy?.notes} {...f} />
      </Card>

      <SubmitButton>{policy ? "Save changes" : "Add policy"}</SubmitButton>
    </form>
  );
}
