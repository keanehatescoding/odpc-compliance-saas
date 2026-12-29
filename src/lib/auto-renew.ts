import { and, desc, eq, exists, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { billingAlertLog, organizations, payments, renewalAttempts, savedCards, type Organization, type SavedCard } from "@/db/schema";
import { recordActivity } from "./activity";
import { afterPaymentCredited } from "./after-payment";
import { abandoned, deliverClaimed, ownClaim, rejectedRecipients, RELEASED } from "./alert-delivery";
import { CURRENCY, recordPayment } from "./billing";
import { formatDate, todayInKenya } from "./dates";
import { formatKsh, type OrgSize } from "./dpa";
import type { SendEmail } from "./email";
import { PaystackError, type Paystack, type PaystackTransaction } from "./paystack";
import {
  accessFor,
  cardLabel,
  dueRenewalAttempt,
  nextRenewalAttemptAt,
  PLAN_PRICES,
  RENEWAL_ATTEMPTS,
  RENEWAL_GIVE_UP_MS,
  toSubunits,
  willAutoRenew,
  type BillingInterval,
} from "./plans";
import { ownerEmails } from "./reminders";

const DAY = 86_400_000;
/** Paystack statuses for a charge that hasn't finished either way. */
const STILL_GOING = new Set(["pending", "ongoing", "processing", "queued"]);
/** How long after an attempt is claimed Paystack may not yet know of its charge. */
const IN_FLIGHT_MS = 10 * 60_000;

export async function savedCardFor(db: Db, orgId: string): Promise<SavedCard | null> {
  const [card] = await db.select().from(savedCards).where(eq(savedCards.orgId, orgId)).limit(1);
  return card ?? null;
}

/**
 * Our reference for a renewal charge, the same each time it's worked out, so
 * Paystack refuses a second charge for the same attempt even if our claim is lost.
 */
export function renewalReference(orgId: string, endsAt: Date, attempt: number): string {
  return `kinga-renew-${orgId.replaceAll("-", "")}-${Math.floor(endsAt.getTime() / 1000)}-${attempt}`;
}

export interface RenewalRunResult {
  checked: number;
  renewed: { orgId: string; paymentId: string }[];
  /** `renewalOff`: this was the last attempt, so renewal was turned off. */
  declined: { orgId: string; attempt: number; reason: string; renewalOff: boolean }[];
  /** Charges whose outcome isn't known yet; the webhook or the next run settles them. */
  pending: { orgId: string; reference: string }[];
  /** Errors in the job itself, such as Paystack being unreachable, or an email that didn't reach every owner. */
  failed: { orgId: string; error: string }[];
}

interface Claimed {
  orgId: string;
  orgName: string;
  endsAt: Date;
  attempt: number;
  attemptId: string;
  paymentId: string;
  reference: string;
  amount: number;
  interval: BillingInterval;
  card: SavedCard;
}

/** A charge already made. The card may have been removed since. */
type Charged = Omit<Claimed, "card">;

/**
 * Charges saved cards for organisations whose access is about to end, or has
 * just ended, and that have automatic renewal on. Each attempt is claimed in
 * renewal_attempts first, with its pending payment, so it's safe to run often
 * and from more than one place. A charge that goes through is credited as any
 * payment is; one that's declined emails the owners, and after the last
 * attempt turns renewal off. A charge still pending is settled whatever has
 * happened since (renewal turned off, the card removed, the period paid for),
 * as the customer may have been charged and its webhook lost.
 */
export async function runAutoRenewals(
  db: Db,
  paystack: Paystack,
  sendEmail: SendEmail,
  opts: { now?: Date; appUrl?: string } = {},
): Promise<RenewalRunResult> {
  const now = opts.now ?? new Date();
  const appUrl = opts.appUrl ?? process.env.APP_URL ?? "http://localhost:3000";
  const result: RenewalRunResult = { checked: 0, renewed: [], declined: [], pending: [], failed: [] };

  const endsAt = sql`greatest(${organizations.trialEndsAt}, coalesce(${organizations.paidUntil}, ${organizations.trialEndsAt}))`;
  const candidates = await db
    .select({ id: organizations.id })
    .from(organizations)
    .leftJoin(savedCards, eq(savedCards.orgId, organizations.id))
    .where(
      or(
        sql`${savedCards.id} is not null and ${organizations.autoRenewInterval} is not null and ${endsAt} between
          ${new Date(now.getTime() - RENEWAL_GIVE_UP_MS).toISOString()}::timestamptz
          and ${new Date(now.getTime() + DAY).toISOString()}::timestamptz`,
        // Only to settle the charge: claimRenewal checks again whether a new one is due.
        exists(
          db
            .select({ id: renewalAttempts.id })
            .from(renewalAttempts)
            .innerJoin(payments, eq(payments.id, renewalAttempts.paymentId))
            .where(and(eq(renewalAttempts.orgId, organizations.id), eq(payments.status, "pending"))),
        ),
      ),
    );

  for (const { id } of candidates) {
    result.checked++;
    try {
      // An earlier charge whose outcome we never heard settles first, so a
      // slow one can't be followed by a second charge for the same period.
      if (!(await settlePendingRenewal(db, paystack, sendEmail, id, now, appUrl, result))) continue;
      const claim = await claimRenewal(db, id, now);
      if (!claim) continue;
      let txn: Awaited<ReturnType<Paystack["chargeAuthorization"]>> | null;
      try {
        txn = await chargeClaimed(db, paystack, claim);
        if (!txn) continue;
      } catch (err) {
        // A bad key (401, 403) or rate limiting (429) says nothing about the card. Those
        // are errors in the job: the payment stays pending, and the next run looks it up.
        if (err instanceof PaystackError && err.status >= 400 && err.status < 500 && ![401, 403, 429].includes(err.status)) {
          await declineRenewal(db, sendEmail, claim, err.reason ?? "Paystack refused the charge", now, appUrl, result);
          continue;
        }
        // It may or may not have gone through. The payment stays pending: the
        // webhook credits it if it did, and the next run looks it up.
        throw err;
      }
      await settleCharge(db, sendEmail, claim, txn, txn.paused, txn.gatewayResponse, now, appUrl, result);
    } catch (err) {
      result.failed.push({ orgId: id, error: err instanceof Error ? err.message : String(err) });
    }
  }
  return result;
}

/**
 * Looks up the organisation's latest renewal charge still marked pending, and
 * settles it. Returns false if it's still going, so no new charge is made.
 */
async function settlePendingRenewal(
  db: Db,
  paystack: Paystack,
  sendEmail: SendEmail,
  orgId: string,
  now: Date,
  appUrl: string,
  result: RenewalRunResult,
): Promise<boolean> {
  const [row] = await db
    .select({ attempt: renewalAttempts, payment: payments })
    .from(renewalAttempts)
    .innerJoin(payments, eq(payments.id, renewalAttempts.paymentId))
    .where(and(eq(renewalAttempts.orgId, orgId), eq(payments.status, "pending")))
    .orderBy(desc(renewalAttempts.createdAt))
    .limit(1);
  if (!row) return true;
  const claim = await claimDetails(db, row.attempt, row.payment);
  if (!claim) return true;

  let txn: PaystackTransaction;
  try {
    txn = await paystack.verify(row.payment.reference);
  } catch (err) {
    if (err instanceof PaystackError && (err.status === 400 || err.status === 404)) {
      // Another run may still be making this charge, and Paystack not know of it yet.
      if (now.getTime() - row.attempt.createdAt.getTime() < IN_FLIGHT_MS) {
        result.pending.push({ orgId, reference: row.payment.reference });
        return false;
      }
      // Paystack never saw it, so it wasn't charged. Forget the attempt so it's made
      // again, unless it was credited or declined meanwhile (under the same lock). If it's
      // too late for that, renewal stops, and the billing job says access has ended.
      await db.transaction(async (tx) => {
        const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId)).for("update");
        const [saved] = await tx.select({ id: savedCards.id }).from(savedCards).where(eq(savedCards.orgId, orgId));
        const [gone] = await tx
          .delete(payments)
          .where(and(eq(payments.id, row.payment.id), eq(payments.status, "pending")))
          .returning({ id: payments.id });
        if (!gone) return;
        await tx.delete(renewalAttempts).where(eq(renewalAttempts.id, row.attempt.id));
        const tooLate = now.getTime() - claim.endsAt.getTime() > RENEWAL_GIVE_UP_MS;
        if (tooLate && saved && renewingFor(org, claim.endsAt, now)) await stopRenewing(tx, claim, { recipients: [], ...RELEASED });
      });
      return true;
    }
    throw err;
  }
  await settleCharge(db, sendEmail, claim, txn, false, null, now, appUrl, result);
  return !STILL_GOING.has(txn.status);
}

async function claimDetails(
  db: Db,
  attempt: typeof renewalAttempts.$inferSelect,
  payment: typeof payments.$inferSelect,
): Promise<Charged | null> {
  const [org] = await db.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, attempt.orgId));
  if (!org) return null;
  return {
    orgId: attempt.orgId,
    orgName: org.name,
    endsAt: attempt.endsAt,
    attempt: attempt.attempt,
    attemptId: attempt.id,
    paymentId: payment.id,
    reference: payment.reference,
    amount: payment.amount,
    interval: payment.interval as BillingInterval,
  };
}

/**
 * Claims the attempt due now, if any, and records its pending payment, under
 * a lock on the organisation (as crediting a payment takes), so a payment
 * that lands meanwhile moves the end date and nothing is charged.
 */
async function claimRenewal(db: Db, orgId: string, now: Date): Promise<Claimed | null> {
  return db.transaction(async (tx) => {
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId)).for("update");
    const [card] = await tx.select().from(savedCards).where(eq(savedCards.orgId, orgId));
    if (!org || !card) return null;
    const { endsAt } = accessFor(org, now);
    if (!willAutoRenew(org, card, endsAt)) return null;
    const attempt = dueRenewalAttempt(endsAt, now);
    if (!attempt) return null;

    const [claimed] = await tx
      .insert(renewalAttempts)
      // Timed by our clock, which is what IN_FLIGHT_MS is measured against.
      .values({ orgId, endsAt, attempt, createdAt: now })
      .onConflictDoNothing()
      .returning({ id: renewalAttempts.id });
    if (!claimed) return null;

    const interval = org.autoRenewInterval;
    const amount = toSubunits(PLAN_PRICES[org.size as OrgSize][interval]);
    const reference = renewalReference(orgId, endsAt, attempt);
    const [payment] = await tx
      .insert(payments)
      .values({ orgId, reference, kind: "subscription", interval, amount, currency: CURRENCY, startedBy: card.savedBy })
      .onConflictDoNothing()
      .returning({ id: payments.id });
    // A payment with this reference already exists: this attempt was made before
    // and its claim since lost. Don't charge again.
    if (!payment) return null;
    await tx.update(renewalAttempts).set({ paymentId: payment.id }).where(eq(renewalAttempts.id, claimed.id));
    return {
      orgId,
      orgName: org.name,
      endsAt,
      attempt,
      attemptId: claimed.id,
      paymentId: payment.id,
      reference,
      amount,
      interval,
      card,
    };
  });
}

/**
 * Makes the claimed charge, holding the organisation's lock while Paystack
 * answers (at most its request timeout), so the organisation can't be deleted,
 * nor the card removed or renewal turned off, between the last check and the
 * charge. If one of those happened since the claim, drops the claim instead
 * and returns null. Once the request is made the lock goes; a charge whose
 * outcome is still open settles later, as any payment does. Meanwhile it holds
 * a pooled connection, and that organisation's billing changes and payments
 * wait; organisations are charged one at a time, so a run holds one at most
 * (README, "Scheduling reminders and alerts").
 */
async function chargeClaimed(db: Db, paystack: Paystack, claim: Claimed) {
  return db.transaction(async (tx) => {
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, claim.orgId)).for("update");
    const [card] = await tx.select().from(savedCards).where(eq(savedCards.orgId, claim.orgId));
    if (!org || org.deletedAt || !org.autoRenewInterval || card?.authorizationCode !== claim.card.authorizationCode) {
      await tx.delete(renewalAttempts).where(eq(renewalAttempts.id, claim.attemptId));
      await tx.delete(payments).where(and(eq(payments.id, claim.paymentId), eq(payments.status, "pending")));
      return null;
    }
    return paystack.chargeAuthorization({
      authorizationCode: claim.card.authorizationCode,
      email: claim.card.email,
      amount: claim.amount,
      currency: CURRENCY,
      reference: claim.reference,
      metadata: { orgId: claim.orgId, interval: claim.interval, renewal: String(claim.attempt) },
    });
  });
}

async function settleCharge(
  db: Db,
  sendEmail: SendEmail,
  claim: Charged,
  txn: PaystackTransaction,
  paused: boolean,
  gatewayResponse: string | null,
  now: Date,
  appUrl: string,
  result: RenewalRunResult,
): Promise<void> {
  if (txn.status === "success" && !paused) {
    // Credit as of when it was paid, so a charge made before the period ended
    // but confirmed after still runs on from the end, without a gap. Found out
    // later than renewals are tried, that could use up most of the period, or all
    // of it, while access was off, so credit it from now, as a late webhook does.
    const late = now.getTime() - claim.endsAt.getTime() > RENEWAL_GIVE_UP_MS;
    const creditFrom = !late && txn.paidAt && txn.paidAt < now ? txn.paidAt : now;
    const recorded = await recordPayment(db, txn, creditFrom);
    if (recorded.result === "credited") {
      await afterPaymentCredited(db, sendEmail, recorded);
      result.renewed.push({ orgId: claim.orgId, paymentId: recorded.paymentId });
    } else if (recorded.result === "already_credited") {
      result.renewed.push({ orgId: claim.orgId, paymentId: claim.paymentId });
    } else {
      result.failed.push({ orgId: claim.orgId, error: `Renewal ${claim.reference} couldn't be credited: ${recorded.result}` });
    }
    return;
  }
  if (!paused && STILL_GOING.has(txn.status)) {
    result.pending.push({ orgId: claim.orgId, reference: claim.reference });
    return;
  }
  const reason = paused
    ? "your bank asked for the charge to be approved, which can't be done for an automatic payment"
    : (gatewayResponse ?? "the charge was declined");
  await declineRenewal(db, sendEmail, claim, reason, now, appUrl, result);
}

/** Whether renewal is still on for the period that ended at `endsAt`: a payment or a change since then wins. */
function renewingFor(org: typeof organizations.$inferSelect | undefined, endsAt: Date, now: Date): boolean {
  return !!org?.autoRenewInterval && accessFor(org, now).endsAt.getTime() === endsAt.getTime();
}

/**
 * Turns renewal off once no try is left for the period, and claims its "ended"
 * email. Returns the claim's id, or null if that email was sent or another run
 * is sending it. Call it with the organisation locked.
 */
async function stopRenewing(
  tx: Pick<Db, "insert" | "update">,
  { orgId, endsAt }: Pick<Charged, "orgId" | "endsAt">,
  ours: { recipients: string[]; claimedAt: Date },
): Promise<string | null> {
  await tx.update(organizations).set({ autoRenewInterval: null }).where(eq(organizations.id, orgId));
  const [ended] = await tx
    .insert(billingAlertLog)
    .values({ orgId, kind: "ended", endsAt, sentAt: null, ...ours })
    // A claim left by a billing run that died before sending is taken over, as that job would.
    .onConflictDoUpdate({
      target: [billingAlertLog.orgId, billingAlertLog.kind, billingAlertLog.endsAt],
      set: ours,
      setWhere: abandoned(billingAlertLog, new Date()),
    })
    .returning({ id: billingAlertLog.id });
  return ended?.id ?? null;
}

/**
 * A renewal charge failed: marks it so, tells the owners, and after the last
 * attempt turns automatic renewal off (the card stays saved). That last email
 * also says access has ended, so it stands in for the usual "ended" email: it
 * claims that one, and if it can't be sent, or no owner has a confirmed
 * address yet, leaves the claim for the billing job, which sends the "ended"
 * email instead, however long ago access ended.
 * If someone pays before the email goes, it isn't sent.
 *
 * If renewal has been turned off since, or the period paid for another way,
 * it's only marked failed: nothing was charged, no other try is coming, and the
 * billing job sends any "ended" email.
 */
async function declineRenewal(
  db: Db,
  sendEmail: SendEmail,
  claim: Charged,
  reason: string,
  now: Date,
  appUrl: string,
  result: RenewalRunResult,
): Promise<void> {
  // Once it's too late to charge for the period, no attempt is left either.
  const tooLate = now.getTime() - claim.endsAt.getTime() > RENEWAL_GIVE_UP_MS;
  const next = tooLate ? null : nextRenewalAttemptAt(claim.endsAt, claim.attempt);
  const to = await ownerEmails(db, claim.orgId);
  const claimedAt = new Date();
  const { card, endedId } = await db.transaction(async (tx) => {
    // The organisation first, then the payment, as crediting one does.
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, claim.orgId)).for("update");
    const [saved] = await tx.select().from(savedCards).where(eq(savedCards.orgId, claim.orgId));
    await tx.update(payments).set({ status: "failed" }).where(and(eq(payments.id, claim.paymentId), eq(payments.status, "pending")));
    await tx.update(renewalAttempts).set({ error: reason }).where(eq(renewalAttempts.id, claim.attemptId));
    if (!saved || !renewingFor(org, claim.endsAt, now)) return { card: null, endedId: null };
    if (!next) {
      // With no confirmed owner to tell yet, the claim is left for the billing job to send once there is one.
      const endedId = await stopRenewing(tx, claim, { recipients: to, claimedAt, ...(to.length === 0 && RELEASED) });
      return { card: saved, endedId };
    }
    return { card: saved, endedId: null };
  });
  result.declined.push({ orgId: claim.orgId, attempt: claim.attempt, reason, renewalOff: card !== null && !next });
  if (!card || to.length === 0) return;

  const mine = endedId ? ownClaim(billingAlertLog, eq(billingAlertLog.id, endedId), claimedAt) : null;
  const email = (recipients: string[]) => renewalFailedEmail(recipients, { ...claim, card }, reason, next, `${appUrl}/billing`);
  const delivery = await deliverClaimed(sendEmail, email(to), {
    label: "renewal failure email",
    current: async () => {
      const [org] = await db.select().from(organizations).where(eq(organizations.id, claim.orgId));
      if (!org || accessFor(org, now).endsAt.getTime() !== claim.endsAt.getTime()) return null;
      // Another try is promised only while renewal is on. After the last one, it's off because we turned it off.
      if (next && !org.autoRenewInterval) return null;
      const owners = await ownerEmails(db, claim.orgId);
      return owners.length > 0 ? email(owners) : null;
    },
    markSent: async (recipients) =>
      mine
        ? db.update(billingAlertLog).set({ sentAt: new Date(), recipients }).where(mine).returning({ id: billingAlertLog.id })
        : null, // nothing was claimed, so there is nothing to record
    release: async () => mine && db.update(billingAlertLog).set(RELEASED).where(mine),
  });
  if (delivery.error) result.failed.push({ orgId: claim.orgId, error: `The renewal failure email: ${delivery.error}` });
}

export function renewalFailedEmail(
  to: string[],
  claim: Pick<Claimed, "orgName" | "endsAt" | "amount" | "interval" | "card">,
  reason: string,
  next: Date | null,
  link: string,
) {
  const card = cardLabel(claim.card);
  const ends = formatDate(todayInKenya(claim.endsAt));
  const lapsedLine = next
    ? `We'll try again on ${formatDate(todayInKenya(next))}. To pay now, by M-Pesa or another card, go to:`
    : `We've stopped trying and turned automatic renewal off. ${claim.orgName}'s subscription ended on ${ends}, so Kinga is read-only until someone pays. You can still see and export all your records and log and manage data breaches. To pay, by M-Pesa or card, go to:`;
  return {
    to,
    subject: next
      ? `${claim.orgName}: we couldn't charge your card for Kinga`
      : `${claim.orgName}: your Kinga subscription has ended`,
    text: [
      "Hello,",
      "",
      `We tried to charge ${formatKsh(claim.amount / 100)} to the ${card} for another ${claim.interval} of Kinga, but it didn't go through: ${reason}.`,
      "",
      lapsedLine,
      "",
      link,
    ].join("\n"),
  };
}

// ---------------------------------------------------------------------------
// Turning renewal on and off, and removing the card, from the Billing page.
// Owners are emailed when renewal stops, since the subscription will then end.
// ---------------------------------------------------------------------------

export type RenewalChangeResult = { ok: true } | { error: string };

export async function setAutoRenew(
  db: Db,
  sendEmail: SendEmail,
  orgId: string,
  interval: BillingInterval | null,
  by: { id: string; name: string; email: string },
  opts: { now?: Date; appUrl?: string } = {},
): Promise<RenewalChangeResult> {
  const now = opts.now ?? new Date();
  const appUrl = opts.appUrl ?? process.env.APP_URL ?? "http://localhost:3000";
  type Changed = { error: string } | { unchanged: true } | { org: Organization };
  const changed = await db.transaction(async (tx): Promise<Changed> => {
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId)).for("update");
    const [card] = await tx.select().from(savedCards).where(eq(savedCards.orgId, orgId));
    if (!org) return { error: "Organisation not found." };
    if (interval && !card) return { error: "There's no saved card. Pay by card and tick “Save my card” to set one up." };
    if (interval && card && !willAutoRenew({ autoRenewInterval: interval }, card, accessFor(org, now).endsAt)) {
      return { error: `The ${cardLabel(card)} expires before your current period ends. Pay with another card to save it.` };
    }
    if (org.autoRenewInterval === interval) return { unchanged: true };
    if (interval) {
      // Once the period has ended, only a charge still to come can renew it. After
      // the last attempt, or too long after the end, none will.
      const { endsAt } = accessFor(org, now);
      if (endsAt <= now) {
        const [made] = await tx
          .select({ last: sql<number | null>`max(${renewalAttempts.attempt})` })
          .from(renewalAttempts)
          .where(and(eq(renewalAttempts.orgId, orgId), eq(renewalAttempts.endsAt, endsAt)));
        if (!dueRenewalAttempt(endsAt, now) || (made?.last ?? 0) >= RENEWAL_ATTEMPTS) {
          return { error: "This period can't be renewed automatically any more. Pay now, and renewal will continue from the next period." };
        }
      }
    }
    await tx.update(organizations).set({ autoRenewInterval: interval }).where(eq(organizations.id, orgId));
    const plan = (i: BillingInterval) => (i === "year" ? "annual" : "monthly");
    await recordActivity(
      tx,
      {
        orgId,
        actorId: by.id,
        area: "billing",
        summary: !interval
          ? "turned automatic renewal off"
          : org.autoRenewInterval
            ? `switched automatic renewal from ${plan(org.autoRenewInterval as BillingInterval)} to ${plan(interval)}`
            : `turned automatic renewal on, ${plan(interval)}`,
      },
      now,
    );
    return { org };
  });
  if ("error" in changed) return { error: changed.error };
  if ("unchanged" in changed || interval) return { ok: true };
  await notifyRenewalStopped(db, sendEmail, changed.org, `${by.name} (${by.email}) turned automatic renewal off.`, now, appUrl);
  return { ok: true };
}

/**
 * Forgets the saved card: here, and on Paystack so it can't be charged with
 * our key. Renewal goes off with it.
 */
export async function removeSavedCard(
  db: Db,
  paystack: Paystack | null,
  sendEmail: SendEmail,
  orgId: string,
  by: { id: string; name: string; email: string },
  opts: { now?: Date; appUrl?: string } = {},
): Promise<RenewalChangeResult> {
  const now = opts.now ?? new Date();
  const appUrl = opts.appUrl ?? process.env.APP_URL ?? "http://localhost:3000";
  const removed = await db.transaction(async (tx) => {
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId)).for("update");
    const [card] = await tx.delete(savedCards).where(eq(savedCards.orgId, orgId)).returning();
    if (!org || !card) return null;
    await tx.update(organizations).set({ autoRenewInterval: null }).where(eq(organizations.id, orgId));
    await recordActivity(tx, { orgId, actorId: by.id, area: "billing", summary: `removed the saved ${cardLabel(card)}` }, now);
    return { org, card };
  });
  if (!removed) return { error: "There's no saved card to remove." };
  if (paystack) {
    await paystack
      .deactivateAuthorization(removed.card.authorizationCode)
      .catch((err) => console.error("Failed to deactivate card on Paystack", orgId, err));
  }
  await notifyRenewalStopped(
    db,
    sendEmail,
    removed.org,
    `${by.name} (${by.email}) removed the saved ${cardLabel(removed.card)}${removed.org.autoRenewInterval ? ", which turns automatic renewal off" : ""}.`,
    now,
    appUrl,
  );
  return { ok: true };
}

/** What `deauthorizeSavedCards` did, for whoever is running it. */
export interface CardDeauthorizeResult {
  removed: { orgId: string; orgName: string; card: string }[];
  /** Cards still saved here: Paystack wouldn't deactivate them, they couldn't be deleted, or they were saved while it ran. */
  failed: { orgId: string; orgName: string; card: string; error: string }[];
  /** Cards removed whose owners couldn't be emailed. A later run won't retry, as the card is gone. */
  unnotified: { orgId: string; orgName: string; card: string; error: string }[];
}

/**
 * How many times `deauthorizeSavedCards` reads the table again, for cards
 * saved by a checkout that credits while it runs. Each pass but the last
 * removes or reports every card it finds, so the cap is only reached if
 * checkouts keep crediting throughout; those cards are then reported instead,
 * because the run can't say it left none chargeable.
 */
const DEAUTHORIZE_PASSES = 10;

/**
 * Forgets every saved card, here and on Paystack, turning automatic renewal
 * off with them. Written for the 21 October 2026 Railway incident
 * (docs/railway-incident-2026-10-21.md): the authorisation codes in
 * `saved_cards` sat in a database whose password may have been read, and
 * rotating the Paystack key doesn't stop a code being charged with the new one.
 *
 * One organisation at a time, in three steps. Renewal goes off first, under
 * the organisation's lock, so a charge already claimed is dropped and no
 * further one is claimed (`chargeClaimed` looks again under the same lock).
 * Then the code is deactivated on Paystack. Only then is the card deleted
 * here, so a code Paystack refuses isn't lost while the card is still
 * chargeable: that card is left saved and reported, and a later run tries it
 * again. `force` deletes it anyway, for when Paystack has revoked the codes
 * out of band instead.
 *
 * The table is read again until nothing is left but the cards already
 * reported, because crediting a checkout saves a card and turns renewal back
 * on (`recordPayment`), and one that credits mid-run would otherwise be left
 * chargeable by a run that reported success. Such a checkout can also replace
 * the code on a row already being dealt with, so a row is only deleted while
 * it still holds the code that was deactivated, and cards are told apart by
 * code as well as row.
 *
 * `reason` is a phrase for the owners and the activity log, such as "a
 * security incident at our hosting provider". Owners are told renewal has
 * stopped, since the next payment is now theirs to make.
 */
export async function deauthorizeSavedCards(
  db: Db,
  paystack: Paystack,
  sendEmail: SendEmail,
  opts: { reason: string; force?: boolean; now?: Date; appUrl?: string },
): Promise<CardDeauthorizeResult> {
  const now = opts.now ?? new Date();
  const appUrl = opts.appUrl ?? process.env.APP_URL ?? "http://localhost:3000";
  const result: CardDeauthorizeResult = { removed: [], failed: [], unnotified: [] };

  /** Takes the organisation's lock and turns renewal off, leaving the card to be dealt with. */
  const stopRenewal = (orgId: string) =>
    db.transaction(async (tx) => {
      const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId)).for("update");
      const [card] = await tx.select().from(savedCards).where(eq(savedCards.orgId, orgId));
      if (!org || !card) return null;
      if (org.autoRenewInterval) {
        await tx.update(organizations).set({ autoRenewInterval: null }).where(eq(organizations.id, orgId));
        // Logged here, with the change, as the card may yet be kept (Paystack refusing it).
        await recordActivity(
          tx,
          { orgId, actorId: null, area: "billing", summary: `turned automatic renewal off after ${opts.reason}` },
          now,
        );
      }
      return { org, card };
    });

  // Cards already reported, by row and code, which a later pass leaves alone,
  // so each pass but the last deals with every card it finds and the passes
  // run out. A checkout replacing a reported card's code makes a new card.
  const reported = new Set<string>();
  const key = (card: { id: string; authorizationCode: string }) => `${card.id}:${card.authorizationCode}`;

  /**
   * `stopRenewal`, but a failure (a dropped connection, say) is reported
   * against the card instead of ending the run with the other cards still
   * chargeable. Renewal may still be on for that one, so it's left untouched.
   * Null when there's nothing more to do with the card.
   */
  const stopOrReport = async (listed: SavedCard, orgName: string) => {
    try {
      return await stopRenewal(listed.orgId);
    } catch (err) {
      reported.add(key(listed));
      result.failed.push({
        orgId: listed.orgId,
        orgName,
        card: cardLabel(listed),
        error: `couldn't turn automatic renewal off: ${err instanceof Error ? err.message : String(err)}`,
      });
      return null;
    }
  };
  for (let pass = 1; ; pass++) {
    const saved = (
      await db
        .select({ card: savedCards, orgName: organizations.name })
        .from(savedCards)
        .innerJoin(organizations, eq(organizations.id, savedCards.orgId))
        .orderBy(savedCards.createdAt)
    ).filter((row) => !reported.has(key(row.card)));
    if (saved.length === 0) break;

    if (pass > DEAUTHORIZE_PASSES) {
      // Saved while this ran, and still arriving. Renewal goes off so they
      // aren't charged, and they're reported for another run.
      for (const { card: listed, orgName } of saved) {
        const stopped = await stopOrReport(listed, orgName);
        // Removed since the list was read, or reported.
        if (!stopped) continue;
        result.failed.push({
          orgId: listed.orgId,
          orgName: stopped.org.name,
          card: cardLabel(stopped.card),
          error: "saved while this was running; run it again",
        });
      }
      break;
    }

    for (const { card: listed, orgName } of saved) {
      const orgId = listed.orgId;
      const stopped = await stopOrReport(listed, orgName);
      // Removed since the list was read, or reported.
      if (!stopped) continue;
      const { org, card } = stopped;
      const label = cardLabel(card);

      let refused: string | null = null;
      try {
        await paystack.deactivateAuthorization(card.authorizationCode);
      } catch (err) {
        refused = err instanceof Error ? err.message : String(err);
      }
      if (refused && !opts.force) {
        reported.add(key(card));
        result.failed.push({ orgId, orgName: org.name, card: label, error: refused });
        continue;
      }

      let gone: "deleted" | "replaced" | "missing";
      try {
        gone = await db.transaction(async (tx) => {
          await tx.select({ id: organizations.id }).from(organizations).where(eq(organizations.id, orgId)).for("update");
          // Only the code just deactivated: a checkout may have replaced it on
          // this row since, and the replacement is dealt with on the next pass.
          const [deleted] = await tx
            .delete(savedCards)
            .where(and(eq(savedCards.id, card.id), eq(savedCards.authorizationCode, card.authorizationCode)))
            .returning({ id: savedCards.id });
          if (!deleted) {
            const [still] = await tx.select({ id: savedCards.id }).from(savedCards).where(eq(savedCards.id, card.id));
            return still ? "replaced" : "missing";
          }
          // An owner may have turned renewal back on since it went off, while the card was still here.
          await tx.update(organizations).set({ autoRenewInterval: null }).where(eq(organizations.id, orgId));
          await recordActivity(
            tx,
            { orgId, actorId: null, area: "billing", summary: `removed the saved ${label} after ${opts.reason}` },
            now,
          );
          return "deleted";
        });
      } catch (err) {
        // The code is deactivated and renewal is off, so carry on with the
        // other cards; this one stays saved for the next run.
        reported.add(key(card));
        result.failed.push({ orgId, orgName: org.name, card: label, error: err instanceof Error ? err.message : String(err) });
        continue;
      }
      if (gone === "missing") continue;
      if (gone === "replaced") {
        // Deactivated, and no longer saved; its replacement gets its own email.
        result.removed.push({ orgId, orgName: org.name, card: label });
        continue;
      }
      const unsent = await notifyRenewalStopped(
        db,
        sendEmail,
        org,
        `We've removed the saved ${label} after ${opts.reason}, and asked our payment provider to deactivate it.` +
          (org.autoRenewInterval ? " That turns automatic renewal off." : ""),
        now,
        appUrl,
      );
      result.removed.push({ orgId, orgName: org.name, card: label });
      if (unsent) result.unnotified.push({ orgId, orgName: org.name, card: label, error: unsent });
    }
  }
  return result;
}

/** Emails the owners that renewal has stopped. Returns why it couldn't reach them all, or null once sent (or with no owner to send to). */
async function notifyRenewalStopped(
  db: Db,
  sendEmail: SendEmail,
  org: { id: string; name: string; trialEndsAt: Date; paidUntil: Date | null },
  what: string,
  now: Date,
  appUrl: string,
): Promise<string | null> {
  const to = await ownerEmails(db, org.id);
  if (to.length === 0) return null;
  const access = accessFor(org, now);
  const ends = formatDate(todayInKenya(access.endsAt));
  try {
    const sent = await sendEmail({
      to,
      subject: `${org.name}: Kinga won't renew automatically`,
      text: [
        "Hello,",
        "",
        what,
        "",
        access.state === "lapsed"
          ? "Kinga stays read-only until someone pays."
          : `${org.name}'s Kinga ${access.state === "trial" ? "free trial" : "subscription"} ends on ${ends} unless someone pays before then. We'll email a reminder 3 days before.`,
        "",
        "Billing, where you can pay or set up renewal again:",
        "",
        `${appUrl}/billing`,
      ].join("\n"),
    });
    const rejected = rejectedRecipients(to, sent?.rejected);
    return rejected.length > 0 ? `The mail server rejected ${rejected.join(", ")}; the others were sent the email.` : null;
  } catch (err) {
    console.error("Failed to send renewal change email", org.id, err);
    return err instanceof Error ? err.message : String(err);
  }
}

/** The latest failed renewal charge for the period ending at `endsAt`, to show on the Billing page. */
export async function lastFailedRenewal(db: Db, orgId: string, endsAt: Date) {
  const [row] = await db
    .select({ attempt: renewalAttempts.attempt, error: renewalAttempts.error, at: renewalAttempts.createdAt })
    .from(renewalAttempts)
    .where(and(eq(renewalAttempts.orgId, orgId), eq(renewalAttempts.endsAt, endsAt), sql`${renewalAttempts.error} is not null`))
    .orderBy(desc(renewalAttempts.attempt))
    .limit(1);
  return row ?? null;
}
