"use client";

import Link from "next/link";
import { PasswordField } from "../password-field";
import { useActionState } from "react";
import { login } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage, TextField } from "@/components/ui";

export function LoginForm({
  notice,
  next,
  email,
}: {
  notice?: { message: string; tone: "error" | "success" };
  next?: string;
  email?: string;
}) {
  const [state, action] = useActionState(login, undefined);
  const f = { errors: state?.errors, values: state?.values };
  return (
    <>
      <h1>Welcome back</h1>
      <p className="mt-2 text-stone-600">Sign in to your Kinga account.</p>
      <form action={action} className="mt-8 space-y-6">
        {state?.message ? <FormMessage message={state.message} /> : notice && <FormMessage {...notice} />}
        {next && <input type="hidden" name="next" value={next} />}
        <TextField name="email" label="Email address" placeholder="you@example.com" type="email" autoComplete="email" initial={email} required {...f} />
        <PasswordField name="password" label="Password" current required errors={state?.errors} />
        <SubmitButton pendingText="Signing in…">Sign in</SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm text-stone-600">
        New to Kinga?{" "}
        <Link href="/signup" className="font-medium text-brand-700 hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
