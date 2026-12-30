"use client";

import Link from "next/link";
import { PasswordField } from "../password-field";
import { useActionState } from "react";
import { signup } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { TermsConsent } from "@/components/terms-consent";
import { FormMessage, SelectField, TextField } from "@/components/ui";
import { TRIAL_DAYS } from "@/lib/plans";
import { ORG_SIZES, SECTORS } from "@/lib/dpa";

export function SignupForm() {
  const [state, action] = useActionState(signup, undefined);
  const f = { errors: state?.errors, values: state?.values };
  return (
    <>
      <h1>Create your account</h1>
      <p className="mt-1 text-sm text-stone-600">Start your {TRIAL_DAYS}-day free trial. No card required.</p>
      <form action={action} className="mt-6 space-y-4">
        <FormMessage message={state?.message} />
        <TextField name="name" label="Your name" autoComplete="name" required {...f} />
        <TextField name="email" label="Work email" type="email" autoComplete="email" required {...f} />
        <PasswordField name="password" label="Password" hint="At least 10 characters." required errors={state?.errors} />

        <TextField name="orgName" label="Organisation name" autoComplete="organization" required {...f} />
        <div className="grid gap-4 sm:grid-cols-2 [&>div]:min-w-0">
          <SelectField name="sector" label="Sector" options={SECTORS} placeholder="Choose a sector" {...f} />
          <SelectField name="size" label="Organisation size" options={ORG_SIZES} placeholder="Choose a size" {...f} />
        </div>
        <TermsConsent errors={state?.errors} dpa />
        <SubmitButton pendingText="Creating account…">Create account</SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm text-stone-600">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-brand-700 hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
