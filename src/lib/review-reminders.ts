import { and, eq, inArray, isNotNull, lte, or, sql, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import type { Db } from "@/db";
import {
  consentRecords,
  dpias,
  interestAssessments,
  organizations,
  policies,
  processingActivities,
  processors,
  reviewReminderLog,
  sharingRecords,
  transfers,
  type Organization,
} from "@/db/schema";
import { abandoned, deliverClaimed, ownClaim, sentOrClaimed } from "./alert-delivery";
import { consentStatus } from "./consent";
import { formatDate, todayInKenya } from "./dates";
import { reviewDatePassed } from "./dpia";
import type { EmailMessage, SendEmail } from "./email";
import { liaStatus, stillReliedOn } from "./lia";
import { accessFor } from "./plans";
import { policyStatus } from "./policy";
import { processorStatus } from "./processor";
import { reminderRecipients } from "./reminders";
import { sharingGaps, sharingStatus } from "./sharing";
import { transferGaps, transferStatus } from "./transfer";

/** A record whose review is due, as the dashboard counts it. */
export interface DueReview {
  orgId: string;
  itemId: string;
  /** What made it due: the review date, or when its activity gained a new risk. Something new here earns a new reminder. */
  cause: string;
  dueOn: string | null;
  text: string;
  path: string;
}

export interface ReviewReminderRunResult {
  /** Organisations with a review due. */
  checked: number;
  sent: { orgId: string; items: number; to: string[] }[];
  failed: { orgId: string; error: string }[];
}

const keyOf = (r: { itemId: string; cause: string }) => `${r.itemId} ${r.cause}`;

/** Every review due today or earlier, oldest first, for one organisation or all of them. */
export async function dueReviews(db: Db, today: string, orgId?: string): Promise<DueReview[]> {
  const due = (org: PgColumn, when: SQL) => and(when, orgId ? eq(org, orgId) : undefined);
  const dpiaRows = await db
    .select()
    .from(dpias)
    .where(due(dpias.orgId, and(isNotNull(dpias.approvedOn), or(lte(dpias.reviewOn, today), sql`cardinality(${dpias.newRiskFactors}) > 0`))!));
  const policyRows = await db.select().from(policies).where(due(policies.orgId, lte(policies.reviewOn, today)));
  const processorRows = await db.select().from(processors).where(due(processors.orgId, lte(processors.contractReviewOn, today)));
  const transferRows = await db
    .select({ transfer: transfers, activity: processingActivities })
    .from(transfers)
    .leftJoin(processingActivities, eq(processingActivities.id, transfers.activityId))
    .where(due(transfers.orgId, lte(transfers.reviewOn, today)));
  const sharingRows = await db
    .select({ sharing: sharingRecords, activity: processingActivities })
    .from(sharingRecords)
    .leftJoin(processingActivities, eq(processingActivities.id, sharingRecords.activityId))
    .where(due(sharingRecords.orgId, lte(sharingRecords.reviewOn, today)));
  // All of their transfers, not only those due, to tell which sharing outside Kenya still needs one.
  const sharingOrgs = [...new Set(sharingRows.map((r) => r.sharing.orgId))];
  const recipients =
    sharingOrgs.length > 0
      ? await db
          .select({ orgId: transfers.orgId, activityId: transfers.activityId, recipient: transfers.recipient })
          .from(transfers)
          .where(inArray(transfers.orgId, sharingOrgs))
      : [];
  const consentRows = await db.select().from(consentRecords).where(due(consentRecords.orgId, lte(consentRecords.reviewOn, today)));
  const liaRows = await db
    .select({ lia: interestAssessments, activity: processingActivities })
    .from(interestAssessments)
    .leftJoin(processingActivities, eq(processingActivities.id, interestAssessments.activityId))
    .where(due(interestAssessments.orgId, lte(interestAssessments.reviewOn, today)));

  const dated = (r: { id: string; orgId: string }, on: string, text: string, path: string): DueReview => ({
    orgId: r.orgId,
    itemId: r.id,
    cause: on,
    dueOn: on,
    text,
    path: `${path}/${r.id}`,
  });
  // As on the dashboard, a record that needs finishing or acting on first isn't called due for review.
  const reviews = [
    ...dpiaRows.filter((d) => reviewDatePassed(d, today)).map((d) => dated(d, d.reviewOn!, `Review the DPIA: ${d.title}`, "/dpia")),
    // Apart from the date, so a risk gained after the date was announced is still announced.
    ...dpiaRows
      .filter((d) => d.newRiskFactors.length > 0)
      .map((d) => ({
        ...dated(d, "", `Review the DPIA, as its activity has a new risk: ${d.title}`, "/dpia"),
        cause: `risk:${d.newRisksAt?.toISOString() ?? "earlier"}`,
        dueOn: null,
      })),
    ...policyRows
      .filter((p) => policyStatus(p, today) === "review_due")
      .map((p) => dated(p, p.reviewOn!, `Review your policy: ${p.title}`, "/policies")),
    ...processorRows
      .filter((p) => processorStatus(p, today) === "review_due")
      .map((p) => dated(p, p.contractReviewOn!, `Review your contract with ${p.name}`, "/processors")),
    ...transferRows
      .filter(({ transfer: t, activity }) => transferStatus(t, today) === "review_due" && transferGaps(t, activity).length === 0)
      .map(({ transfer: t }) => dated(t, t.reviewOn!, `Review the transfer to ${t.recipient}`, "/transfers")),
    ...sharingRows
      .filter(
        ({ sharing: s, activity }) =>
          sharingStatus(s, today) === "review_due" && sharingGaps(s, activity, recipients.filter((t) => t.orgId === s.orgId)).length === 0,
      )
      .map(({ sharing: s }) => dated(s, s.reviewOn!, `Review the data sharing with ${s.recipient}`, "/sharing")),
    ...consentRows
      .filter((c) => consentStatus(c, today) === "review_due")
      .map((c) => dated(c, c.reviewOn!, `Review the consent wording: ${c.name}`, "/consents")),
    ...liaRows
      .filter(({ lia: l, activity }) => liaStatus(l, today) === "review_due" && !stillReliedOn(l, activity ?? undefined))
      .map(({ lia: l }) => dated(l, l.reviewOn!, `Review the legitimate interest assessment: ${l.name}`, "/lia")),
  ];
  // Those with no date come last.
  return reviews.sort((a, b) => (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999") || a.text.localeCompare(b.text));
}

/**
 * Emails each organisation one summary of the reviews it has due, when there's
 * one it hasn't been told about, and at most once a day. The new ones are
 * claimed in review_reminder_log before the email goes out, as with the other
 * alerts, so it is safe to run often. A lapsed organisation can't record a
 * review, so it's told once it pays.
 */
export async function runReviewReminders(
  db: Db,
  sendEmail: SendEmail,
  opts: { now?: Date; appUrl?: string } = {},
): Promise<ReviewReminderRunResult> {
  // Claims are checked, made and marked sent at the time they happen: a run may reach an organisation long after it began.
  const clock = () => opts.now ?? new Date();
  const appUrl = opts.appUrl ?? process.env.APP_URL ?? "http://localhost:3000";
  const result: ReviewReminderRunResult = { checked: 0, sent: [], failed: [] };

  const orgIds = new Set((await dueReviews(db, todayInKenya(clock()))).map((r) => r.orgId));
  for (const orgId of orgIds) {
    result.checked++;
    // The organisation's row is locked, so overlapping runs can't split its reviews between two emails.
    const claim = await db.transaction(async (tx) => {
      const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId)).for("update");
      const claimedAt = clock();
      const today = todayInKenya(claimedAt);
      if (!canReview(org, claimedAt)) return null;
      const log = await tx
        .select()
        .from(reviewReminderLog)
        .where(and(eq(reviewReminderLog.orgId, orgId), sentOrClaimed(reviewReminderLog, claimedAt)));
      // One email a day, and none while another run is still sending one, which may have begun before midnight.
      if (log.some((l) => !l.sentAt || todayInKenya(l.sentAt) === today)) return null;
      const told = new Set(log.map(keyOf));
      const reviews = await dueReviews(tx, today, orgId);
      const fresh = reviews.filter((r) => !told.has(keyOf(r)));
      if (fresh.length === 0) return null;
      const to = await reminderRecipients(tx, org);
      if (to.length === 0) return null;
      const claimed = await tx
        .insert(reviewReminderLog)
        .values(fresh.map((r) => ({ orgId, itemId: r.itemId, cause: r.cause, recipients: to, claimedAt, sentAt: null })))
        // A claim left by a run that died before sending is taken over.
        .onConflictDoUpdate({
          target: [reviewReminderLog.itemId, reviewReminderLog.cause],
          set: { recipients: to, claimedAt },
          setWhere: abandoned(reviewReminderLog, claimedAt),
        })
        .returning({ id: reviewReminderLog.id, itemId: reviewReminderLog.itemId, cause: reviewReminderLog.cause });
      if (claimed.length === 0) return null;
      const keys = new Set(claimed.map(keyOf));
      return { claimed, keys, told, claimedAt, message: reviewEmail(org.name, to, reviews, keys, appUrl) };
    });
    if (!claim) continue;

    const mine = ownClaim(reviewReminderLog, eq(reviewReminderLog.orgId, orgId), claim.claimedAt);
    let items = claim.keys.size;
    const delivery = await deliverClaimed(sendEmail, claim.message, {
      label: "review reminder",
      // A review may have been recorded, or the organisation changed or deleted, since the claim.
      current: async () => {
        const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
        if (!canReview(org, clock())) return null;
        // One that came due since the claim is left for the next email.
        const reviews = (await dueReviews(db, todayInKenya(clock()), orgId)).filter((r) => claim.keys.has(keyOf(r)) || claim.told.has(keyOf(r)));
        const due = new Set(reviews.map(keyOf));
        const settled = claim.claimed.filter((c) => !due.has(keyOf(c)));
        items = claim.claimed.length - settled.length;
        // Those no longer due aren't in the email, so they mustn't be marked sent with it.
        if (settled.length > 0) await db.delete(reviewReminderLog).where(and(mine, inArray(reviewReminderLog.id, settled.map((c) => c.id))));
        const to = await reminderRecipients(db, org);
        return items > 0 && to.length > 0 ? reviewEmail(org.name, to, reviews, claim.keys, appUrl) : null;
      },
      markSent: (recipients) =>
        db.update(reviewReminderLog).set({ sentAt: clock(), recipients }).where(mine).returning({ id: reviewReminderLog.id }),
      release: () => db.delete(reviewReminderLog).where(mine),
    });
    if (delivery.sent) result.sent.push({ orgId, items, to: delivery.sent });
    if (delivery.error) result.failed.push({ orgId, error: delivery.error });
  }
  return result;
}

function canReview(org: Organization | undefined, now: Date): org is Organization {
  return Boolean(org && !org.deletedAt && accessFor(org, now).state !== "lapsed");
}

/** The summary: the reviews named in `fresh` first, then any still waiting from an earlier email. */
export function reviewEmail(orgName: string, to: string[], reviews: DueReview[], fresh: Set<string>, appUrl: string): EmailMessage {
  const line = (r: DueReview) => [`- ${r.text}${r.dueOn ? ` (due ${formatDate(r.dueOn)})` : ""}`, `  ${appUrl}${r.path}`];
  const now = reviews.filter((r) => fresh.has(keyOf(r)));
  const waiting = reviews.filter((r) => !fresh.has(keyOf(r)));
  return {
    to,
    subject: `${orgName}: ${now.length === 1 ? "a review is due" : `${now.length} reviews are due`}`,
    text: [
      `Hello,`,
      ``,
      `${now.length === 1 ? "This review is" : "These reviews are"} now due for ${orgName}:`,
      ``,
      ...now.flatMap(line),
      ...(waiting.length > 0 ? [``, `Still waiting from earlier emails:`, ``, ...waiting.flatMap(line)] : []),
      ``,
      `Once you've reviewed something, open it in Kinga, make any changes and set the next review date.`,
      ``,
      `We'll only email again when another review comes due. Until then, anything outstanding stays on your dashboard:`,
      `${appUrl}/dashboard`,
    ].join("\n"),
  };
}
