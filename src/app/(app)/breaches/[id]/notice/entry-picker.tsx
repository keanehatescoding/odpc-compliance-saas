"use client";

import { useActionState } from "react";
import { chooseNoticeEntries } from "@/app/actions/breaches";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";

/** Chooses which incident-log entries go into the draft. The draft below shows what was last saved. */
export function EntryPicker({
  breachId,
  role,
  entries,
}: {
  breachId: string;
  /** Decides who the draft goes to, so choices made for one recipient aren't saved for another. */
  role: string;
  entries: { id: string; at: string; note: string; inNotice: boolean }[];
}) {
  const [state, action] = useActionState(chooseNoticeEntries, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="breachId" value={breachId} />
      <input type="hidden" name="role" value={role} />
      <FormMessage message={state?.message} tone={state?.message === "Draft updated." ? "success" : "error"} />
      <fieldset>
        <legend className="font-semibold">Steps to include from the incident log</legend>
        <p className="mt-1 text-sm text-stone-600">
          Only the entries you tick go into the notification. Leave out anything private to your organisation. The rest stay in the log.
        </p>
        <div className="mt-3 space-y-3">
          {entries.map((e) => (
            <label key={e.id} className="flex items-start gap-3 text-sm">
              <input type="hidden" name="shown" value={e.id} />
              {e.inNotice && <input type="hidden" name="wasIn" value={e.id} />}
              <input type="checkbox" name="inNotice" value={e.id} defaultChecked={e.inNotice} className="mt-0.5 size-4 shrink-0 accent-brand-600" />
              <span className="min-w-0">
                <span className="block text-xs text-stone-500">{e.at}</span>
                <span className="break-words whitespace-pre-line">{e.note}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {entries.length > 0 ? (
        <SubmitButton variant="secondary">Update the draft</SubmitButton>
      ) : (
        <p className="text-sm text-stone-600">The log is empty. Add notes on the breach page.</p>
      )}
    </form>
  );
}
