import { z } from "zod";

/**
 * The Terms, Privacy Notice and Data Processing Agreement. Change the version
 * whenever the Terms or the DPA change in substance; each account records the
 * version it agreed to at signup.
 */
export const TERMS_VERSION = "2026-12-23";

/** How many days ahead the Terms and DPA promise to email owners about a change (see lib/legal-notices). */
export const LEGAL_NOTICE_DAYS = 30;

/** The signup forms' required "I agree" checkbox. */
export const termsAgreed = z.literal("on", { error: "Agree to the terms to create an account." });

/** How long payment records outlive a deleted organisation: s.23 of the Tax Procedures Act, 2015. */
export const TAX_RECORD_YEARS = 5;

/**
 * Who processes personal data for Kinga. (KRA isn't one: it receives sales by law.) Listed in the Privacy Notice and the
 * DPA, so keep it in step with the deployment (README, "Caveats").
 */
export const SUBPROCESSORS = [
  {
    name: "Cloudflare R2",
    what: "Stores uploaded ODPC registration certificates.",
    where: "Western Europe (automatic bucket placement)",
  },
  {
    name: "Microsoft Azure",
    what: "Hosts the server that runs the app and its database, and keeps encrypted backups of the database.",
    where: "United Arab Emirates (server) and Italy (backups)",
  },
  {
    name: "Resend",
    what: "Delivers reminders, alerts, invitations, receipts and sign-in emails, and keeps a log of them.",
    where: "Ireland (sending) and the United States (records)",
  },
  {
    name: "Paystack",
    what: "Takes payments by M-Pesa and card, and keeps the card for automatic renewal if you ask.",
    where: "Kenya and Nigeria",
  },
] as const;
