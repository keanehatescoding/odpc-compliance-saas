import type { Metadata } from "next";
import { LegalLinks } from "@/components/legal-links";
import { Logo } from "@/components/logo";
import { getCurrentUser } from "@/lib/session";
import { CheckForm } from "./check-form";

export const metadata: Metadata = {
  title: "Do I need to register with the ODPC?",
  description: "Answer five questions to see whether your organisation has to register with Kenya's Data Commissioner, and what it costs.",
};

/** Open to anyone. The answers stay in the browser: nothing is sent or saved. */
export default async function RegistrationCheckPage() {
  const signedIn = Boolean(await getCurrentUser());
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6">
      <header className="py-6">
        <Logo />
      </header>
      <main className="pb-16">
        <h1 className="text-2xl font-semibold tracking-tight">Do I need to register with the ODPC?</h1>
        <p className="mt-2 text-sm text-stone-600">
          Organisations that hold personal data about people in Kenya, including their own staff, usually have to register with the Office of the Data
          Protection Commissioner. Some small ones don&apos;t. Your answers stay in your browser.
        </p>
        <CheckForm signedIn={signedIn} />
      </main>
      <footer className="flex flex-col gap-2 border-t border-stone-200 py-6 text-xs text-stone-500 sm:flex-row sm:justify-between">
        <span>Kinga helps you organise compliance work. It is not legal advice.</span>
        <LegalLinks />
      </footer>
    </div>
  );
}
