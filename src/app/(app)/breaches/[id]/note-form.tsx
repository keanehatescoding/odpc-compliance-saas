"use client";

import { useActionState } from "react";
import { addBreachUpdate } from "@/app/actions/breaches";
import { SubmitButton } from "@/components/submit-button";
import { CheckboxField, FormMessage, TextArea } from "@/components/ui";
import { NOTIFY_WHOM } from "@/lib/breach";
import type { RegistrationRole } from "@/lib/dpa";

export function NoteForm({ breachId, role }: { breachId: string; role: RegistrationRole }) {
  const [state, action] = useActionState(addBreachUpdate, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="breachId" value={breachId} />
      <input type="hidden" name="role" value={role} />
      <FormMessage message={state?.message} tone={state?.message === "Note added." ? "success" : "error"} />
      <TextArea
        name="note"
        label="Add to the log"
        placeholder="e.g. Asked the group admin to delete the message; confirmed deleted at 14:20."
        errors={state?.errors}
        values={state?.values}
      />
      <CheckboxField
        name="inNotice"
        label={`Include in the draft notification to ${NOTIFY_WHOM[role]}`}
        hint="Leave this off for anything private to your organisation. You can change it on the draft."
        values={state?.values}
      />
      <SubmitButton variant="secondary" pendingText="Adding…">
        Add note
      </SubmitButton>
    </form>
  );
}
