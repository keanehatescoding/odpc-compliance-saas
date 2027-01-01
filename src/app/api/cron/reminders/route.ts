import { timingSafeEqual } from "node:crypto";
import { db } from "@/db";
import { runAutoRenewals } from "@/lib/auto-renew";
import { prunePayments, runBillingAlerts } from "@/lib/billing";
import { runBreachAlerts } from "@/lib/breach-alerts";
import { runComplaintAlerts } from "@/lib/complaint-alerts";
import { createEmailSender } from "@/lib/email";
import { pruneVerificationTokens } from "@/lib/email-verification";
import { etimsFromEnv } from "@/lib/etims";
import { runEtimsRetries } from "@/lib/etims-invoices";
import { runLegalNotices } from "@/lib/legal-notices";
import { runParticularChangeAlerts } from "@/lib/particulars-alerts";
import { pruneResetTokens } from "@/lib/password-reset";
import { paystackFromEnv } from "@/lib/paystack";
import { pruneRateLimits } from "@/lib/rate-limit";
import { runReminders } from "@/lib/reminders";
import { runReviewReminders } from "@/lib/review-reminders";
import { runSubjectRequestAlerts } from "@/lib/subject-request-alerts";
import { pruneInvitations } from "@/lib/team";

// For schedulers that call a URL (Vercel Cron, GitHub Actions, cron-job.org).
// Send `Authorization: Bearer $CRON_SECRET`.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const ok =
    Boolean(secret) &&
    given.length === expected.length &&
    timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) return new Response("Unauthorized", { status: 401 });

  const send = createEmailSender();
  const reminders = await runReminders(db, send);
  const breaches = await runBreachAlerts(db, send);
  const requests = await runSubjectRequestAlerts(db, send);
  const complaints = await runComplaintAlerts(db, send);
  const particulars = await runParticularChangeAlerts(db, send);
  const reviews = await runReviewReminders(db, send);
  // Charge saved cards before the billing emails, so a renewal that goes through isn't followed by an "ended" email.
  const paystack = paystackFromEnv();
  const renewals = paystack ? await runAutoRenewals(db, paystack, send) : null;
  const billing = await runBillingAlerts(db, send);
  // Send KRA any eTIMS invoices that didn't go through when their payment was credited.
  const etimsClient = etimsFromEnv();
  const etims = etimsClient ? await runEtimsRetries(db, etimsClient) : null;
  const notices = await runLegalNotices(db, send);
  // Housekeeping: drop stale login counters, expired reset, verification and invitation links, and unpaid checkouts.
  await pruneRateLimits(db);
  await pruneResetTokens(db);
  await pruneVerificationTokens(db);
  await pruneInvitations(db);
  await prunePayments(db);
  const results = { reminders, breaches, requests, complaints, particulars, reviews, renewals, billing, etims, notices };
  // Logged here, as some failures are reported only once and not every scheduler can
  // print the response: it lists who was emailed, and a GitHub Actions log can be public.
  for (const [job, result] of Object.entries(results)) {
    if (result?.failed.length) console.error(`The hourly job's ${job} had failures:`, JSON.stringify(result.failed));
  }
  const failed =
    reminders.failed.length + breaches.failed.length + requests.failed.length + complaints.failed.length + particulars.failed.length + reviews.failed.length + (renewals?.failed.length ?? 0) + billing.failed.length + (etims?.failed.length ?? 0) + notices.failed.length > 0;
  return Response.json(results, { status: failed ? 500 : 200 });
}
