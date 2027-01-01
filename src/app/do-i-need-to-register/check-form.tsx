"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { CHECK_ANSWER, CheckAnswer, CheckQuestions, keepNoneAlone } from "@/components/registration-check";
import { buttonClass, Card } from "@/components/ui";
import type { OrgKind } from "@/lib/dpa";
import { checkRegistration, type CheckPurpose, type CheckResult, type CheckRole, type StaffBand, type TurnoverBand } from "@/lib/registration-check";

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
    keepNoneAlone(e);
    if ((e.target as HTMLInputElement).name === "purposes") setMissing(false);
  }

  return (
    <>
      <Card className="mt-6">
        <noscript>
          <p className="mb-5 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">This check needs JavaScript. Turn it on and reload the page.</p>
        </noscript>
        <form onSubmit={submit} onChange={changed}>
          <fieldset disabled={!ready} className="space-y-7">
            <CheckQuestions missing={missing} />
            <button type="submit" className={buttonClass.primary}>
              Check
            </button>
          </fieldset>
        </form>
      </Card>

      {result && (
        <div ref={answer} tabIndex={-1} className={`mt-6 rounded-lg border p-5 text-sm text-stone-800 outline-none ${CHECK_ANSWER[result.outcome].tone}`}>
          <h2 className="text-lg font-semibold text-stone-900">{CHECK_ANSWER[result.outcome].title}</h2>
          <CheckAnswer result={result} />
          <div className="mt-4">
            {signedIn ? (
              <Link href="/registrations/check" className={buttonClass.primary}>
                Save a check for your organisation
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
