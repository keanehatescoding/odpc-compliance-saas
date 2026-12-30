"use client";

import { CertificateInput } from "./certificate-upload";
import { useActionState } from "react";
import { saveRegistration } from "@/app/actions/registrations";
import { SubmitButton } from "@/components/submit-button";
import { Card, FormMessage, SelectField, TextArea, TextField } from "@/components/ui";
import { REGISTRATION_ROLES } from "@/lib/dpa";
import type { Registration } from "@/db/schema";

export function RegistrationForm({ registration, today }: { registration?: Registration; today?: string }) {
  const [state, action] = useActionState(saveRegistration, undefined);
  const f = { errors: state?.errors, values: state?.values };
  return (
    <Card className="max-w-2xl">
      <form action={action} className="space-y-5">
        {registration && <input type="hidden" name="id" value={registration.id} />}
        <FormMessage message={state?.message} />
        <SelectField
          name="role"
          label="Registered as"
          options={REGISTRATION_ROLES}
          initial={registration?.role}
          placeholder="Choose one"
          hint="A controller decides why and how personal data is processed. A processor handles data on a controller's behalf."
          {...f}
        />
        <TextField name="certificateNumber" label="Certificate number" initial={registration?.certificateNumber ?? ""} {...f} />
        {!registration && (
          <label className="block rounded-xl border border-dashed border-stone-300 bg-stone-50 p-4 text-sm">
            <span className="font-medium">Upload certificate (optional)</span>
            <span className="mb-3 mt-1 block text-stone-600">Choose a PDF up to 5 MB. You can also add it after registration.</span>
            <CertificateInput />
          </label>
        )}
        <div className="grid gap-5 sm:grid-cols-3">
          <TextField
            name="appliedOn"
            label="Application date"
            type="date"
            max={today}
            initial={registration?.appliedOn ?? ""}
            hint="Latest application or renewal filed."
            {...f}
          />
          <TextField name="issuedOn" label="Issue date" type="date" max={today} initial={registration?.issuedOn ?? ""} {...f} />
          <TextField
            name="expiresOn"
            label="Expiry date"
            type="date"
            initial={registration?.expiresOn ?? ""}
            hint={`Leave blank to use issue date + 24 months${registration ? "; a date counted that way follows the issue date if you correct it" : ""}.`}
            {...f}
          />
        </div>
        <TextArea name="notes" label="Notes" initial={registration?.notes ?? ""} {...f} />
        <SubmitButton>{registration ? "Save changes" : "Add registration"}</SubmitButton>
      </form>
    </Card>
  );
}
