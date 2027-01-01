"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { buttonClass, Card } from "@/components/ui";
import { FEE_BANDS, formatKsh, ODPC_FEES, ORG_KINDS, type OrgKind } from "@/lib/dpa";
import {
  CHECK_PURPOSES,
  CHECK_ROLES,
  checkRegistration,
  STAFF_BANDS,
  TURNOVER_BANDS,
  type CheckOutcome,
  type CheckPurpose,
  type CheckResult,
  type CheckRole,
  type StaffBand,
  type TurnoverBand,
} from "@/lib/registration-check";

const ANSWER: Record<CheckOutcome, { title: string; tone: string }> = {
  required: { title: "Yes, you need to register", tone: "border-amber-300 bg-amber-50" },
  odpc_expects: { title: "Yes, the ODPC expects you to register", tone: "border-amber-300 bg-amber-50" },
  exempt: { title: "You probably don't need to register", tone: "border-emerald-300 bg-emerald-50" },
};

const never = () => () => {};

export function CheckForm({ signedIn }: { signedIn: boolean }) {
  const [result, setResult] = useState<CheckResult | null>(null);
  const [missing, setMissing] = useState(false);
  // Off until this runs in the browser. Before then the browser would submit the form itself, putting the answers in the URL.
  const ready = useSyncExternalStore(never, () => true, () => false);
  const answer = useRef<HTMLDivElement>(null);

  // So a keyboard or screen reader user lands on the answer, which appears below the form.
  useEffect(() => {
    if (result) answer.current?.focus();
  }, [result]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const purposes = d.getAll("purposes") as (CheckPurpose | "none")[];
    setMissing(purposes.length === 0);
    if (purposes.length === 0) return;
    setResult(
      checkRegistration({
        kind: d.get("kind") as OrgKind,
        staff: d.get("staff") as StaffBand,
        turnover: d.get("turnover") as TurnoverBand,
        role: d.get("role") as CheckRole,
        purposes: purposes.filter((p) => p !== "none"),
      }),
    );
  }

  /** An answer on screen always belongs to the choices above it. */
  function changed(e: FormEvent<HTMLFormElement>) {
    setResult(null);
    const box = e.target as HTMLInputElement;
    if (box.name !== "purposes" || !box.checked) return;
    setMissing(false);
    for (const other of e.currentTarget.querySelectorAll<HTMLInputElement>('[name="purposes"]')) {
      if ((other.value === "none") !== (box.value === "none")) other.checked = false;
    }
  }

  return (
    <>
      <Card className="mt-6">
        <noscript>
          <p className="mb-5 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">This check needs JavaScript. Turn it on and reload the page.</p>
        </noscript>
        <form onSubmit={submit} onChange={changed}>
          <fieldset disabled={!ready} className="space-y-7">
            <Choices name="kind" legend="What kind of organisation is it?" options={ORG_KINDS} />
            <Choices name="staff" legend="How many staff does it have?" options={STAFF_BANDS} />
            <Choices
              name="turnover"
              legend="What was its income last year?"
              hint="For a charity or other non-profit, use the budget it spent last year."
              options={TURNOVER_BANDS}
            />
            <Choices name="role" legend="Whose purposes does it use personal data for?" options={CHECK_ROLES} />
            <fieldset aria-describedby={missing ? "purposes-error" : undefined}>
              <legend className="text-sm font-medium text-stone-900">Does it do any of these?</legend>
              <p className="mt-1 text-xs text-stone-500">Tick all that apply.</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {Object.entries({ ...CHECK_PURPOSES, none: "None of these" }).map(([value, label]) => (
                  <label key={value} className="flex items-start gap-3 text-sm">
                    <input type="checkbox" name="purposes" value={value} className="mt-0.5 size-4 shrink-0 accent-brand-600" />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              {missing && (
                <p id="purposes-error" role="alert" className="mt-2 text-sm text-red-700">
                  Tick what applies, or “None of these”.
                </p>
              )}
            </fieldset>
            <button type="submit" className={buttonClass.primary}>
              Check
            </button>
          </fieldset>
        </form>
      </Card>

      {result && (
        <div ref={answer} tabIndex={-1} className={`mt-6 rounded-lg border p-5 text-sm text-stone-800 outline-none ${ANSWER[result.outcome].tone}`}>
          <h2 className="text-lg font-semibold text-stone-900">{ANSWER[result.outcome].title}</h2>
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
          <div className="mt-4">
            {signedIn ? (
              <Link href="/registrations" className={buttonClass.primary}>
                Go to your registrations
              </Link>
            ) : (
              <Link href="/signup" className={buttonClass.primary}>
                {result.outcome === "exempt" ? "Keep your records in Kinga" : "Track your registration in Kinga"}
              </Link>
            )}
          </div>
        </div>
      )}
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

function Choices({ name, legend, hint, options }: { name: string; legend: string; hint?: string; options: Record<string, string> }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-stone-900">{legend}</legend>
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
      <div className="mt-3 space-y-2">
        {Object.entries(options).map(([value, label]) => (
          <label key={value} className="flex items-start gap-3 text-sm">
            <input type="radio" name={name} value={value} required className="mt-0.5 size-4 shrink-0 accent-brand-600" />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
