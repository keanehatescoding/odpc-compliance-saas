"use client";

import { useActionState, useState, type FormEvent } from "react";
import { saveRegistrationCheck } from "@/app/actions/registrations";
import { CheckQuestions, keepNoneAlone, type CheckDefaults } from "@/components/registration-check";
import { SubmitButton } from "@/components/submit-button";
import { Card, FormMessage } from "@/components/ui";

export function SavedCheckForm({ saved }: { saved?: CheckDefaults }) {
  const [state, action] = useActionState(saveRegistrationCheck, undefined);
  const [missing, setMissing] = useState(false);
  // After a refusal the form keeps what was chosen, not what was saved before.
  const sent = state?.values;
  const defaults = sent ? ({ ...sent, purposes: [sent.purposes ?? []].flat() } as CheckDefaults) : saved;

  function submit(e: FormEvent<HTMLFormElement>) {
    const none = !new FormData(e.currentTarget).has("purposes");
    setMissing(none);
    if (none) e.preventDefault();
  }

  function changed(e: FormEvent<HTMLFormElement>) {
    keepNoneAlone(e);
    if ((e.target as HTMLInputElement).name === "purposes") setMissing(false);
  }

  return (
    <Card className="max-w-3xl">
      <form action={action} onSubmit={submit} onChange={changed} className="space-y-7">
        <FormMessage message={state?.message} />
        <CheckQuestions defaults={defaults} missing={missing} />
        <SubmitButton>Save and see the answer</SubmitButton>
      </form>
    </Card>
  );
}
