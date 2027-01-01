import type { FormEvent } from "react";
import { FEE_BANDS, formatKsh, ODPC_FEES, ORG_KINDS } from "@/lib/dpa";
import { CHECK_PURPOSES, CHECK_ROLES, STAFF_BANDS, TURNOVER_BANDS, type CheckOutcome, type CheckResult } from "@/lib/registration-check";

// The registration check's questions and answer, shared by the public page and
// the one that saves the answer.

export const CHECK_ANSWER: Record<CheckOutcome, { title: string; tone: string }> = {
  required: { title: "Yes, you need to register", tone: "border-amber-300 bg-amber-50" },
  odpc_expects: { title: "Yes, the ODPC expects you to register", tone: "border-amber-300 bg-amber-50" },
  exempt: { title: "You probably don't need to register", tone: "border-emerald-300 bg-emerald-50" },
};

export const NO_PURPOSE_TICKED = "Tick what applies, or “None of these”.";

/** What each question starts with; a question left out starts blank. */
export type CheckDefaults = Partial<Record<"kind" | "staff" | "turnover" | "role", string>> & { purposes?: readonly string[] };

/** Keeps "None of these" and the rest from being ticked together. */
export function keepNoneAlone(e: FormEvent<HTMLFormElement>) {
  const box = e.target as HTMLInputElement;
  if (box.name !== "purposes" || !box.checked) return;
  for (const other of e.currentTarget.querySelectorAll<HTMLInputElement>('[name="purposes"]')) {
    if ((other.value === "none") !== (box.value === "none")) other.checked = false;
  }
}

export function CheckQuestions({ defaults = {}, missing }: { defaults?: CheckDefaults; missing: boolean }) {
  return (
    <>
      <Choices name="kind" legend="What kind of organisation is it?" options={ORG_KINDS} initial={defaults.kind} />
      <Choices name="staff" legend="How many staff does it have?" options={STAFF_BANDS} initial={defaults.staff} />
      <Choices
        name="turnover"
        legend="What was its income last year?"
        hint="For a charity or other non-profit, use the budget it spent last year."
        options={TURNOVER_BANDS}
        initial={defaults.turnover}
      />
      <Choices name="role" legend="Whose purposes does it use personal data for?" options={CHECK_ROLES} initial={defaults.role} />
      <fieldset aria-describedby={missing ? "purposes-error" : undefined}>
        <legend className="text-sm font-medium text-stone-900">Does it do any of these?</legend>
        <p className="mt-1 text-xs text-stone-500">Tick all that apply.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {Object.entries({ ...CHECK_PURPOSES, none: "None of these" }).map(([value, label]) => (
            <label key={value} className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                name="purposes"
                value={value}
                defaultChecked={defaults.purposes?.includes(value) ?? false}
                className="mt-0.5 size-4 shrink-0 accent-brand-600"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
        {missing && (
          <p id="purposes-error" role="alert" className="mt-2 text-sm text-red-700">
            {NO_PURPOSE_TICKED}
          </p>
        )}
      </fieldset>
    </>
  );
}

/** Why, what it costs, and where that comes from. */
export function CheckAnswer({ result }: { result: CheckResult }) {
  return (
    <>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {result.reasons.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      <Advice result={result} />
      <p className="mt-4 text-xs text-stone-600">
        Based on regulation 13 and the Second and Third Schedules of the Data Protection (Registration of Data Controllers and Data Processors)
        Regulations, 2021, and the{" "}
        <a href="https://www.odpc.go.ke/faqs/" className="underline">
          ODPC&apos;s FAQ
        </a>
        . This is a guide, not legal advice. Confirm with the ODPC if you&apos;re unsure.
      </p>
    </>
  );
}

function Advice({ result }: { result: CheckResult }) {
  if (result.outcome === "exempt") {
    return (
      <p className="mt-3">
        The rest of the law still applies. You still have to handle personal data lawfully, answer people&apos;s requests, report breaches and protect
        data sent outside Kenya. Check again if you grow or take on new kinds of work.
      </p>
    );
  }
  const fee = ODPC_FEES[result.band];
  const twice = result.registrations === 2;
  return (
    <>
      {result.outcome === "odpc_expects" && (
        <p className="mt-3">
          The Regulations themselves don&apos;t name you, so you may be exempt on paper. Registering is the safer choice, or ask the ODPC to confirm in
          writing that you don&apos;t need to.
        </p>
      )}
      <p className="mt-3">
        <strong>Fee:</strong> {formatKsh(fee.registration * result.registrations)} to register and {formatKsh(fee.renewal * result.registrations)} to renew
        every two years ({FEE_BANDS[result.band].toLowerCase()}).
        {twice && " That covers two registrations, one as a controller and one as a processor, each with its own fee."}
      </p>
      {result.band === "public" && (
        <p className="mt-3">If you&apos;re part of a national or county department and fully government funded, the department registers and pays for you.</p>
      )}
    </>
  );
}

function Choices({ name, legend, hint, options, initial }: { name: string; legend: string; hint?: string; options: Record<string, string>; initial?: string }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-stone-900">{legend}</legend>
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
      <div className="mt-3 space-y-2">
        {Object.entries(options).map(([value, label]) => (
          <label key={value} className="flex items-start gap-3 text-sm">
            <input type="radio" name={name} value={value} required defaultChecked={value === initial} className="mt-0.5 size-4 shrink-0 accent-brand-600" />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
