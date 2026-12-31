"use client";

import { useActionState, useState } from "react";
import { saveBreach } from "@/app/actions/breaches";
import { SubmitButton } from "@/components/submit-button";
import { Card, CheckboxField, FormMessage, SelectField, TextArea, TextField } from "@/components/ui";
import type { Breach } from "@/db/schema";
import { BREACH_KINDS, BREACH_RISKS, LISTED_DATA, LISTED_DATA_KEYS, listedDataKey, NO_SUBJECT_NOTICE_GROUNDS, NOTIFY_WHOM } from "@/lib/breach";
import { toKenyaDateTimeLocal } from "@/lib/dates";
import { REGISTRATION_ROLES, SENSITIVE_CATEGORIES } from "@/lib/dpa";

const local = (d: Date | null | undefined) => (d ? toKenyaDateTimeLocal(d) : "");

export function BreachForm({
  breach,
  activities,
  linkedActivityIds = [],
  defaults,
}: {
  breach?: Breach;
  activities: { id: string; name: string }[];
  linkedActivityIds?: string[];
  /** Prefills for a new breach: the current time and the reporter's contact details. */
  defaults?: { discoveredAt: string; contactPerson: string };
}) {
  const [state, action] = useActionState(saveBreach, undefined);
  const f = { errors: state?.errors, values: state?.values };
  // The version these fields were filled from. Adding a note refreshes the page around the form
  // without replacing what was typed, so this must not move on with it.
  const [openedVersion] = useState(breach?.updatedAt.toISOString());
  const changed = state?.changed;

  const pick = (name: string, saved: string[]) => new Set(state?.values ? [state.values[name] ?? []].flat() : saved);
  const sensitive = pick("sensitiveCategories", breach?.sensitiveCategories ?? []);
  const linked = pick("activityIds", linkedActivityIds);
  const listed = pick("listedData", breach?.listedData ?? []);

  // The role chosen on the form, which may not be saved yet.
  const [role, setRole] = useState<string | undefined>(breach?.role);
  const savedListed = listedDataKey(breach?.listedData ?? []);
  const conflictOf = (r: unknown, risk: unknown, data: string[]) => (r === "controller" && risk === "unlikely" ? listedDataKey(data) : "");
  // The listed data an "unlikely" assessment contradicts, to warn before saving. Empty when there's no conflict.
  const [conflict, setConflict] = useState(conflictOf(breach?.role, breach?.risk, breach?.listedData ?? []));
  const confirmedFor = f.values ? f.values.unlikelyConfirmed : breach?.unlikelyConfirmed ? savedListed : undefined;
  const followChoices = (form: HTMLFormElement) => {
    const data = new FormData(form);
    setRole(String(data.get("role")));
    setConflict(conflictOf(data.get("role"), data.get("risk"), data.getAll("listedData").map(String)));
  };
  // A refused save puts the fields back to what was submitted without a change event, so follow it here.
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state?.values) {
      setRole(String(state.values.role));
      setConflict(conflictOf(state.values.role, state.values.risk, [...listed]));
    }
  }

  return (
    <form action={action} onChange={(e) => followChoices(e.currentTarget)} className="max-w-3xl space-y-6">
      {breach && <input type="hidden" name="id" value={breach.id} />}
      {breach && <input type="hidden" name="updatedAt" value={openedVersion} />}
      {/* Keeps the choice to save over someone's changes when the save is then refused for another reason. */}
      {!changed && f.values?.overwrite && <input type="hidden" name="overwrite" value={String(f.values.overwrite)} />}
      <FormMessage message={state?.message} />
      {state?.errors && <FormMessage message="Some fields need attention. See the messages below." />}
      {breach && changed && (
        <div role="alert" className="space-y-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-stone-800">
          <p>
            <strong>Not saved yet.</strong> This breach was changed after you opened it. What you typed is still below.
          </p>
          {changed.edits.length > 0 && (
            <ul className="list-disc space-y-1 pl-5">
              {changed.edits.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          )}
          <p>
            <a href={`/breaches/${breach.id}`} target="_blank" className="font-medium underline">
              Open the latest version in a new tab
            </a>{" "}
            and copy anything you want to keep into the fields below. Saving replaces every field with what is on this page.
          </p>
          <label className="flex items-start gap-3">
            {/* Keyed so that a further change by someone else clears the tick. */}
            <input
              key={changed.version}
              type="checkbox"
              name="overwrite"
              value={changed.version}
              className="mt-0.5 size-4 accent-brand-600"
            />
            <span className="font-medium">I&apos;ve checked their changes. Save what is on this page</span>
          </label>
        </div>
      )}

      <Card className="space-y-5">
        <h2 className="font-semibold">What happened</h2>
        <TextField name="title" label="Short title" placeholder="e.g. Parents' list sent to wrong WhatsApp group" initial={breach?.title} {...f} />
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField name="kind" label="Type of breach" options={BREACH_KINDS} placeholder="Choose one" initial={breach?.kind} {...f} />
          <SelectField
            name="role"
            label="For this data, you are the"
            options={REGISTRATION_ROLES}
            initial={breach?.role ?? "controller"}
            hint="Processors notify their controller within 48 hours; controllers notify the ODPC within 72."
            {...f}
          />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="discoveredAt"
            label="When you became aware"
            type="datetime-local"
            hint="Nairobi time. The notification clock starts here."
            initial={breach ? local(breach.discoveredAt) : defaults?.discoveredAt}
            {...f}
          />
          <TextField
            name="occurredAt"
            label="When it happened (if known)"
            type="datetime-local"
            initial={local(breach?.occurredAt)}
            {...f}
          />
        </div>
        <TextArea name="description" label="Description" rows={4} hint="What happened, and what is known so far." initial={breach?.description} {...f} />
        <TextArea name="discoveryNotes" label="How you became aware" rows={2} hint="Who noticed, and how. The notification has to say this (reg. 38)." initial={breach?.discoveryNotes} {...f} />
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold">People and data affected</h2>
        <div className="grid gap-5 sm:grid-cols-[1fr_12rem]">
          <TextField name="dataSubjects" label="Who is affected" placeholder="e.g. Parents, Students" initial={breach?.dataSubjects} {...f} />
          <TextField
            name="approxSubjects"
            label="Approx. number"
            inputMode="numeric"
            hint="Leave blank if unknown."
            initial={breach?.approxSubjects?.toString() ?? ""}
            {...f}
          />
        </div>
        <TextArea name="dataCategories" label="Personal data involved" hint="e.g. Names, phone numbers, fee balances" initial={breach?.dataCategories} {...f} />
        <fieldset>
          <legend className="text-sm font-medium text-stone-800">Sensitive personal data involved</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {SENSITIVE_CATEGORIES.map((c) => (
              <label key={c} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="sensitiveCategories" value={c} defaultChecked={sensitive.has(c)} className="size-4 accent-brand-600" />
                {c}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset aria-describedby="listedData-hint">
          <legend className="text-sm font-medium text-stone-800">Did the breach expose any of this?</legend>
          <p id="listedData-hint" className="mt-1 text-xs text-stone-500">
            The law takes a breach of this data to carry a real risk of harm (reg. 37). Tick a line only if people&apos;s full names or ID
            numbers were exposed with it, except the last, which counts without them. Leave out data that was already public before the
            breach, or that a written law requires or permits to be disclosed.
          </p>
          <div className="mt-2 grid gap-2">
            {LISTED_DATA_KEYS.map((k) => (
              <label key={k} className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="listedData" value={k} defaultChecked={listed.has(k)} className="mt-0.5 size-4 shrink-0 accent-brand-600" />
                {LISTED_DATA[k]}
              </label>
            ))}
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                name="listedDataNone"
                defaultChecked={f.values ? f.values.listedDataNone === "on" : breach?.listedDataNone}
                className="mt-0.5 size-4 shrink-0 accent-brand-600"
              />
              None of these
            </label>
          </div>
          {state?.errors?.listedData?.map((e) => (
            <p key={e} className="mt-1.5 text-xs text-red-700">
              {e}
            </p>
          ))}
        </fieldset>
        {activities.length > 0 && (
          <fieldset>
            <legend className="text-sm font-medium text-stone-800">Processing activities affected</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {activities.map((a) => (
                <label key={a.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="activityIds" value={a.id} defaultChecked={linked.has(a.id)} className="size-4 accent-brand-600" />
                  {a.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <CheckboxField
          name="dataUnintelligible"
          label="The data was encrypted or otherwise unreadable to whoever got it"
          hint="If so, you may not need to tell affected people directly."
          initial={breach?.dataUnintelligible}
          values={f.values}
        />
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold">Risk assessment</h2>
        <SelectField
          name="risk"
          label="Risk of harm to the people affected"
          options={BREACH_RISKS}
          initial={breach?.risk ?? "unassessed"}
          hint="Consider identity theft, fraud, financial loss, discrimination, distress, and whether sensitive or children's data is involved."
          {...f}
        />
        {conflict && (
          <div className="space-y-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-stone-800">
            <p>
              You ticked data the law takes to carry a real risk of harm. A breach of it must be notified to the ODPC within 72 hours, even
              if you think harm is unlikely. Choose “Real risk of harm” unless this breach is different, for example because nobody
              unauthorised accessed or got the data.
            </p>
            <label className="flex items-start gap-3">
              {/* Keyed so that ticking other listed data clears the confirmation. */}
              <input
                key={conflict}
                type="checkbox"
                name="unlikelyConfirmed"
                value={conflict}
                defaultChecked={confirmedFor === conflict}
                className="mt-0.5 size-4 accent-brand-600"
              />
              <span>
                <span className="font-medium">This breach is different, and we don&apos;t need to notify the ODPC</span>
                <span className="block text-xs text-stone-600">Explain why below. The ODPC may ask to see your reasoning.</span>
              </span>
            </label>
          </div>
        )}
        <TextArea name="riskNotes" label="Likely consequences and your reasoning" rows={4} initial={breach?.riskNotes} {...f} />
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold">Response</h2>
        <TextArea name="measures" label="Measures taken or proposed" hint="Containment, recovery, and steps to stop it happening again." initial={breach?.measures} {...f} />
        <TextArea name="subjectAdvice" label="What affected people should do" hint="e.g. watch for phishing SMS, change passwords, contact their bank." initial={breach?.subjectAdvice} {...f} />
        <TextField name="unauthorisedParty" label="Who got the data (if known)" initial={breach?.unauthorisedParty} {...f} />
        <TextField
          name="contactPerson"
          label="Contact person for this breach"
          hint="Name, role and contact details, usually your data protection officer."
          initial={breach ? breach.contactPerson : defaults?.contactPerson}
          {...f}
        />
      </Card>

      {breach && (
        <>
          <Card className="space-y-5">
            <h2 className="font-semibold">Notifications</h2>
            {breach.notifiedAt && role !== breach.role && (
              <CheckboxField
                name="recipientConfirmed"
                label={`The date below is when we notified ${NOTIFY_WHOM[role === "processor" ? "processor" : "controller"]}`}
                hint={`It was recorded as notifying ${NOTIFY_WHOM[breach.role]}. If that is right, change or clear the date instead.`}
                values={f.values}
              />
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                name="notifiedAt"
                label={role === "processor" ? "Controller notified on" : "ODPC notified on"}
                type="datetime-local"
                initial={local(breach.notifiedAt)}
                {...f}
              />
              <TextField name="notificationRef" label="Reference number" initial={breach.notificationRef} {...f} />
            </div>
            <TextArea name="delayReason" label="Reasons for any delay" hint="Required if notification was late." initial={breach.delayReason} {...f} />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="subjectsNotifiedAt" label="Affected people notified on" type="datetime-local" initial={local(breach.subjectsNotifiedAt)} {...f} />
              <TextField name="subjectsNotifiedHow" label="How" placeholder="e.g. SMS and email to each parent" initial={breach.subjectsNotifiedHow} {...f} />
            </div>
            {/* Hidden, not removed, so switching role and back keeps what was typed. Disabled fields aren't submitted. */}
            <fieldset hidden={role !== "controller"} disabled={role !== "controller"} className="space-y-5">
              <SelectField
                name="noSubjectNoticeGround"
                label="If you won't tell them, or not yet, why"
                options={NO_SUBJECT_NOTICE_GROUNDS}
                placeholder="We have told them, or will"
                hint="If nobody could read the data, tick that box under “People and data affected” instead."
                initial={breach.noSubjectNoticeGround ?? ""}
                {...f}
              />
              <TextArea
                name="noSubjectNoticeReason"
                label="Explain why"
                hint="Goes into the notification to the ODPC, which has to give the grounds for not telling people (reg. 38(2))."
                initial={breach.noSubjectNoticeReason}
                {...f}
              />
            </fieldset>
          </Card>

          <Card className="space-y-5">
            <h2 className="font-semibold">Close-out</h2>
            <TextField name="closedAt" label="Closed on" type="datetime-local" hint="Close the breach once it is contained and all notifications are done." initial={local(breach.closedAt)} {...f} />
            <TextArea name="lessons" label="Lessons learned" initial={breach.lessons} {...f} />
          </Card>
        </>
      )}

      <SubmitButton>{breach ? "Save changes" : "Log breach"}</SubmitButton>
    </form>
  );
}
