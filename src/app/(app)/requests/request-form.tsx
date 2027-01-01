"use client";

import { useActionState } from "react";
import { saveSubjectRequest } from "@/app/actions/subject-requests";
import { SubmitButton } from "@/components/submit-button";
import { Card, FormMessage, SelectField, TextArea, TextField } from "@/components/ui";
import type { SubjectRequest } from "@/db/schema";
import { isRestriction, kindInfo, REQUEST_KIND_KEYS, REQUEST_KINDS, REQUEST_OUTCOMES, THIRD_PARTY_ANSWERS } from "@/lib/subject-request";

const KIND_OPTIONS = Object.fromEntries(REQUEST_KIND_KEYS.map((k) => [k, `${REQUEST_KINDS[k].label} (${REQUEST_KINDS[k].days ? `${REQUEST_KINDS[k].days} days` : "no set time"})`]));

export function RequestForm({
  request,
  defaults,
  sharedWith,
}: {
  request?: SubjectRequest;
  defaults?: { receivedOn: string };
  /** Who the processor register and the RoPA say data goes to. */
  sharedWith?: { processors: string[]; recipients: { activity: string; recipients: string }[] };
}) {
  const [state, action] = useActionState(saveSubjectRequest, undefined);
  const f = { errors: state?.errors, values: state?.values };
  // Restricting instead only answers a correction or erasure.
  const { restricted: _r, ...otherOutcomes } = REQUEST_OUTCOMES;
  const outcomes = request && (kindInfo(request.kind).restrictInstead || request.outcome === "restricted") ? REQUEST_OUTCOMES : otherOutcomes;
  // After a refused save this is the kind just chosen, so what it asks for can be filled in.
  const automated = request && (state?.values?.kind ?? request.kind) === "automated";
  // Once shown they stay, so a refused save that changes the kind doesn't lose what was typed.
  const showReview = automated || (request && state?.values?.reviewedBy !== undefined);
  const tell = request && kindInfo(request.kind).tellThirdParties;

  return (
    <form action={action} className="max-w-3xl space-y-6">
      {request && <input type="hidden" name="id" value={request.id} />}
      {request && <input type="hidden" name="updatedAt" value={request.updatedAt.toISOString()} />}
      <FormMessage message={state?.message} />
      {state?.errors && <FormMessage message="Some fields need attention. See the messages below." />}

      <Card className="space-y-5">
        <h2 className="font-semibold">The request</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField
            name="kind"
            label="What they asked for"
            options={KIND_OPTIONS}
            placeholder="Choose one"
            hint="The days to respond are set by the Data Protection (General) Regulations. The law gives no number for two of these."
            initial={request?.kind}
            {...f}
          />
          <TextField
            name="receivedOn"
            label="Received on"
            type="date"
            hint="Any deadline counts from this day."
            initial={request ? request.receivedOn : defaults?.receivedOn}
            {...f}
          />
        </div>
        <TextArea
          name="details"
          label="Details"
          rows={4}
          hint="What they asked for, in their words where possible, and which records it concerns."
          initial={request?.details}
          {...f}
        />
        <TextField name="channel" label="How it arrived" placeholder="e.g. Email to info@, letter, at reception" initial={request?.channel} {...f} />
      </Card>

      <Card id="who-asked" className="space-y-5">
        <h2 className="font-semibold">Who asked</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="requesterName" label="Data subject" initial={request?.requesterName} {...f} />
          <TextField name="requesterContact" label="Contact details" placeholder="Phone or email" initial={request?.requesterContact} {...f} />
        </div>
        <TextField
          name="representative"
          label="Made on their behalf by (if anyone)"
          placeholder="e.g. Parent, guardian, advocate"
          hint="A parent or guardian for a child, a guardian or administrator for someone who can't act because of a disability, or anyone they've authorised (s.27 of the Act)."
          initial={request?.representative}
          {...f}
        />
        <TextField
          name="representativeAuthority"
          label="What shows they may act for them"
          placeholder="e.g. Signed letter and a copy of both IDs; birth certificate"
          hint="Check this before you respond. If you're not sure, you can hold the request until you've seen proof."
          initial={request?.representativeAuthority}
          {...f}
        />
        <TextField
          name="identityCheck"
          label="How you confirmed who they are"
          placeholder="e.g. Checked national ID at reception"
          hint="Don't hand over or change personal data until you're sure who is asking."
          initial={request?.identityCheck}
          {...f}
        />
      </Card>

      {request && (
        <Card className="space-y-5">
          <h2 className="font-semibold">Your response</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField
              name="outcome"
              label="Outcome"
              options={outcomes}
              placeholder="Not yet responded"
              initial={request.outcome ?? ""}
              {...f}
            />
            <TextField name="respondedOn" label="Responded on" type="date" initial={request.respondedOn ?? ""} {...f} />
          </div>
          {showReview && (
            <>
              <TextField
                name="reviewedBy"
                label="Who reconsidered the decision"
                placeholder="e.g. Jane Atieno, head of credit"
                hint="A person with the authority to change it. Choose &ldquo;Done as asked&rdquo; once they've reconsidered it, even if the decision stays the same."
                initial={request.reviewedBy}
                {...f}
              />
              <TextArea
                name="reviewConsidered"
                label="What they took into account"
                placeholder="e.g. The score and how it was reached, and the payslips they sent"
                initial={request.reviewConsidered}
                {...f}
              />
            </>
          )}
          <TextArea
            name="response"
            label={automated ? "What you did, and the outcome" : "What you did, and why if you didn't do as asked"}
            rows={4}
            hint={
              automated
                ? "You must tell the person both in writing. If you decline, give them your reasons."
                : kindInfo(request.kind).restrictInstead
                ? "If you decline, you must give the person your reasons in writing. If you restricted the data instead, say what it's evidence for and how you told them."
                : "If you decline, you must give the person your reasons in writing."
            }
            initial={request.response}
            {...f}
          />
        </Card>
      )}

      {request && tell && (
        <Card id="third-parties" className="space-y-5">
          <div className="space-y-2">
            <h2 className="font-semibold">Third parties</h2>
            <p className="text-sm text-stone-700">
              {request.kind === "restriction"
                ? `If you've shared this data with anyone relevant, you must tell them it's now restricted, within the same ${kindInfo(request.kind).days} days (${tell.provision}).`
                : `If you've shared this data with anyone who uses it, take all reasonable steps to tell them ${request.outcome === "restricted" ? "what was asked for and that the data is restricted instead" : `about the ${tell.what}`} (${tell.provision}).`}{" "}
              {request.outcome === "declined" && "You declined this request, so you can leave this unanswered."}
            </p>
            {sharedWith && sharedWith.processors.length + sharedWith.recipients.length > 0 && (
              <details className="text-sm text-stone-700">
                <summary className="cursor-pointer font-medium">Who your records say you share data with</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 break-words">
                  {sharedWith.processors.length > 0 && <li>Processors: {sharedWith.processors.join(", ")}</li>}
                  {sharedWith.recipients.map((r, i) => (
                    <li key={i}>
                      {r.activity}: {r.recipients}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField
              name="thirdParties"
              label="Was the data shared with anyone?"
              options={THIRD_PARTY_ANSWERS}
              placeholder="Not answered yet"
              initial={request.thirdParties ?? ""}
              {...f}
            />
            <TextField name="thirdPartiesToldOn" label="Told them on" type="date" hint="The day you told the last of them." initial={request.thirdPartiesToldOn ?? ""} {...f} />
          </div>
          <TextArea
            name="thirdPartiesNotes"
            label="Who they are, and how you told them"
            hint="If you couldn't tell someone, say why and what you tried. You can list who to tell before you've done it."
            initial={request.thirdPartiesNotes}
            {...f}
          />
        </Card>
      )}

      {request && isRestriction(request) && (
        <Card id="lifting" className="space-y-5">
          <div className="space-y-2">
            <h2 className="font-semibold">Lifting the restriction</h2>
            <p className="text-sm text-stone-700">
              Before you start using the data normally again, tell the person (s.34(2)(b) of the Data Protection Act). Leave
              &ldquo;Lifted on&rdquo; empty while it&apos;s still restricted.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField name="liftToldOn" label="Told the person on" type="date" initial={request.liftToldOn ?? ""} {...f} />
            <TextField name="liftedOn" label="Lifted on" type="date" initial={request.liftedOn ?? ""} {...f} />
          </div>
          <TextArea
            name="liftNotes"
            label="Why it was lifted, and how you told them"
            placeholder="e.g. Accuracy checked and the record corrected; told by email"
            initial={request.liftNotes}
            {...f}
          />
        </Card>
      )}

      <SubmitButton>{request ? "Save changes" : "Log request"}</SubmitButton>
    </form>
  );
}
