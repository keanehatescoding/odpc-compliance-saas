import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { deleteOrganization } from "@/lib/account";
import { CLAIM_LEASE_MS } from "@/lib/alert-delivery";
import { deauthorizeSavedCards, removeSavedCard, renewalReference, runAutoRenewals, setAutoRenew } from "@/lib/auto-renew";
import { dueBillingAlert, PENDING_PAYMENT_KEEP_MS, prunePayments, recordPayment, runBillingAlerts, startCheckout } from "@/lib/billing";
import type { EmailMessage, SendEmail } from "@/lib/email";
import { createPaystack, PaystackError, type Paystack, type PaystackTransaction } from "@/lib/paystack";
import { addPeriod, cardLabel, cardUsable, dueRenewalAttempt, TRIAL_DAYS } from "@/lib/plans";
import { openTestDb } from "./helpers/db";

const { activityLog, billingAlertLog, memberships, organizations, payments, renewalAttempts, savedCards, users } = schema;

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const t0 = new Date("2026-10-05T09:00:00Z");
const later = (ms: number) => new Date(t0.getTime() + ms);
const trialEnd = later(TRIAL_DAYS * DAY);
/** Where access ends after the first (monthly) payment. */
const ends = addPeriod(trialEnd, "month");
const at = (ms: number) => new Date(ends.getTime() + ms);

let db: Db;
let orgId: string;
let ownerId: string;

const card = {
  code: "AUTH_abc123",
  reusable: true,
  channel: "card",
  brand: "visa",
  last4: "4242",
  expMonth: 12,
  expYear: 2030,
};

type Charge = Parameters<Paystack["chargeAuthorization"]>[0];
type ChargeReply = (Partial<PaystackTransaction> & { paused?: boolean; gatewayResponse?: string | null }) | Error;

function fakePaystack(replies: ChargeReply[] = [], verifies: (Partial<PaystackTransaction> | Error)[] = []) {
  const charges: Charge[] = [];
  const verified: string[] = [];
  const deactivated: string[] = [];
  const paystack: Paystack = {
    async initialize(p) {
      return { authorizationUrl: `https://checkout.paystack.com/${p.reference}` };
    },
    async verify(reference) {
      verified.push(reference);
      const r = verifies.shift() ?? { status: "success" };
      if (r instanceof Error) throw r;
      const [p] = await db.select().from(payments).where(eq(payments.reference, reference));
      return { reference, status: "success", amount: p.amount, currency: "KES", channel: "card", paidAt: null, ...r };
    },
    async chargeAuthorization(p) {
      charges.push(p);
      const r = replies.shift() ?? { status: "success" };
      if (r instanceof Error) throw r;
      return {
        reference: p.reference,
        status: "success",
        amount: p.amount,
        currency: p.currency,
        channel: "card",
        paidAt: null,
        paused: false,
        gatewayResponse: null,
        ...r,
      };
    },
    async deactivateAuthorization(code) {
      deactivated.push(code);
    },
    async refunds() {
      throw new Error("not used");
    },
  };
  return { paystack, charges, verified, deactivated };
}

/** Pays for a month at t0, as Paystack would report it. */
async function pay(opts: { saveCard?: boolean; channel?: string; authorization?: typeof card | null } = {}) {
  const { paystack } = fakePaystack();
  const r = await startCheckout(db, paystack, {
    orgId,
    userId: ownerId,
    email: "owner@sunrise.ke",
    size: "micro_small",
    item: { kind: "subscription", interval: "month", saveCard: opts.saveCard ?? true },
    callbackUrl: "http://localhost:3000/billing/callback",
  });
  if ("error" in r) throw new Error(r.error);
  const [p] = await db.select().from(payments).where(eq(payments.reference, r.url.split("/").pop()!));
  await recordPayment(
    db,
    {
      reference: p.reference,
      status: "success",
      amount: p.amount,
      currency: "KES",
      channel: opts.channel ?? "card",
      paidAt: t0,
      authorization: opts.authorization === undefined ? card : opts.authorization,
      customerEmail: "owner@sunrise.ke",
    },
    t0,
  );
  return p;
}

async function org() {
  const [o] = await db.select().from(organizations).where(eq(organizations.id, orgId));
  return o;
}

/** The test database, running `between` just before its nth transaction starts. */
function beforeTransaction(n: number, between: () => Promise<unknown>): Db {
  let count = 0;
  return new Proxy(db, {
    get(target, prop, receiver) {
      if (prop !== "transaction") return Reflect.get(target, prop, receiver);
      return async (...args: Parameters<Db["transaction"]>) => {
        if (++count === n) await between();
        return target.transaction(...args);
      };
    },
  });
}

function inbox() {
  const sent: EmailMessage[] = [];
  return { sent, send: async (m: EmailMessage) => void sent.push(m) };
}

beforeEach(async () => {
  db = await openTestDb();

  const [o] = await db
    .insert(organizations)
    .values({ name: "Sunrise Academy", sector: "education", size: "micro_small", trialEndsAt: trialEnd })
    .returning({ id: organizations.id });
  orgId = o.id;
  const [u] = await db
    .insert(users)
    .values({ email: "owner@sunrise.ke", name: "Wanjiku", passwordHash: "x", emailVerifiedAt: t0 })
    .returning({ id: users.id });
  ownerId = u.id;
  await db.insert(memberships).values({ orgId, userId: ownerId, role: "owner" });
});

describe("saving a card", () => {
  it("saves a reusable card the payer agreed to save, and turns renewal on for the same interval", async () => {
    await pay();
    expect(await org()).toMatchObject({ autoRenewInterval: "month", paidUntil: ends });
    const [saved] = await db.select().from(savedCards).where(eq(savedCards.orgId, orgId));
    expect(saved).toMatchObject({
      authorizationCode: "AUTH_abc123",
      email: "owner@sunrise.ke",
      brand: "visa",
      last4: "4242",
      expMonth: 12,
      expYear: 2030,
      savedBy: ownerId,
    });
  });

  it("needs consent, a card and Paystack saying it can be charged again", async () => {
    await pay({ saveCard: false });
    await pay({ channel: "mobile_money", authorization: { ...card, channel: "mobile_money" } });
    await pay({ authorization: { ...card, reusable: false } });
    await pay({ authorization: null });
    expect(await db.select().from(savedCards)).toEqual([]);
    expect((await org()).autoRenewInterval).toBeNull();
  });

  it("replaces the saved card when another is saved", async () => {
    await pay();
    await pay({ authorization: { ...card, code: "AUTH_new", last4: "1111" } });
    const saved = await db.select().from(savedCards);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ authorizationCode: "AUTH_new", last4: "1111" });
  });
});

describe("renewal schedule", () => {
  it("tries a day before the end, a day after and three days after, catching up with one charge", () => {
    expect(dueRenewalAttempt(ends, at(-25 * HOUR))).toBeNull();
    expect(dueRenewalAttempt(ends, at(-DAY))).toBe(1);
    expect(dueRenewalAttempt(ends, at(DAY - 1))).toBe(1);
    expect(dueRenewalAttempt(ends, at(DAY))).toBe(2);
    expect(dueRenewalAttempt(ends, at(3 * DAY))).toBe(3);
    expect(dueRenewalAttempt(ends, at(7 * DAY))).toBe(3);
    expect(dueRenewalAttempt(ends, at(7 * DAY + 1))).toBeNull();
  });

  it("treats a card as working to the end of its expiry month", () => {
    const c = { brand: "visa", last4: "4242", expMonth: 2, expYear: 2027 };
    expect(cardUsable(c, new Date("2027-02-28T23:59:59Z"))).toBe(true);
    expect(cardUsable(c, new Date("2027-03-01T00:00:00Z"))).toBe(false);
    expect(cardUsable({ ...c, expMonth: null }, new Date("2099-01-01"))).toBe(true);
    expect(cardLabel(c)).toBe("Visa ending 4242");
  });
});

describe("charging the saved card", () => {
  it("charges once as the period ends, extends access and emails a receipt", async () => {
    await pay();
    const { paystack, charges } = fakePaystack();
    const { sent, send } = inbox();

    expect((await runAutoRenewals(db, paystack, send, { now: at(-2 * DAY) })).checked).toBe(0);
    const r = await runAutoRenewals(db, paystack, send, { now: at(-12 * HOUR) });
    expect(r).toMatchObject({ checked: 1, declined: [], failed: [] });
    expect(r.renewed).toHaveLength(1);
    expect(charges).toEqual([
      {
        authorizationCode: "AUTH_abc123",
        email: "owner@sunrise.ke",
        amount: 300_000,
        currency: "KES",
        reference: renewalReference(orgId, ends, 1),
        metadata: { orgId, interval: "month", renewal: "1" },
      },
    ]);
    expect((await org()).paidUntil).toEqual(addPeriod(ends, "month"));
    expect(sent.map((m) => m.subject)).toEqual([expect.stringMatching(/^Kinga receipt R-000002/)]);

    // The next run, and one an hour later, have nothing to do.
    await runAutoRenewals(db, paystack, send, { now: at(-11 * HOUR) });
    await runAutoRenewals(db, paystack, send, { now: at(-10 * HOUR) });
    expect(charges).toHaveLength(1);
  });

  it("charges once when two jobs run at the same time", async () => {
    await pay();
    const { paystack, charges } = fakePaystack();
    const { send } = inbox();
    await Promise.all([
      runAutoRenewals(db, paystack, send, { now: at(-HOUR) }),
      runAutoRenewals(db, paystack, send, { now: at(-HOUR) }),
    ]);
    expect(charges).toHaveLength(1);
  });

  it("never reuses a reference, even if the claim is lost", async () => {
    await pay();
    const first = fakePaystack([{ status: "failed", gatewayResponse: "Insufficient Funds" }]);
    await runAutoRenewals(db, first.paystack, inbox().send, { now: at(-HOUR) });
    await db.delete(renewalAttempts);
    const again = fakePaystack();
    await runAutoRenewals(db, again.paystack, inbox().send, { now: at(-HOUR) });
    expect(again.charges).toEqual([]);
  });

  it("retries a declined card twice, then turns renewal off and says access has ended", async () => {
    await pay();
    const { paystack, charges } = fakePaystack([
      { status: "failed", gatewayResponse: "Insufficient Funds" },
      { status: "success", paused: true },
      { status: "failed", gatewayResponse: "Do Not Honor" },
    ]);
    const { sent, send } = inbox();

    const first = await runAutoRenewals(db, paystack, send, { now: at(-HOUR) });
    expect(first.declined).toEqual([{ orgId, attempt: 1, reason: "Insufficient Funds", renewalOff: false }]);
    expect(sent[0].subject).toBe("Sunrise Academy: we couldn't charge your card for Kinga");
    expect(sent[0].text).toContain("KSh 3,000 to the Visa ending 4242");
    expect(sent[0].text).toMatch(/We'll try again on/);
    // While renewal is pending, no "ended" email.
    expect((await runBillingAlerts(db, send, { now: at(HOUR) })).sent).toEqual([]);

    const second = await runAutoRenewals(db, paystack, send, { now: at(DAY) });
    expect(second.declined[0]).toMatchObject({ attempt: 2, reason: expect.stringMatching(/bank asked/), renewalOff: false });

    const third = await runAutoRenewals(db, paystack, send, { now: at(3 * DAY) });
    expect(third.declined[0]).toMatchObject({ attempt: 3, renewalOff: true });
    expect(sent.at(-1)!.subject).toBe("Sunrise Academy: your Kinga subscription has ended");
    expect(sent.at(-1)!.text).toMatch(/turned automatic renewal off/);

    expect(charges.map((c) => c.reference)).toEqual([1, 2, 3].map((n) => renewalReference(orgId, ends, n)));
    expect(await org()).toMatchObject({ autoRenewInterval: null, paidUntil: ends });
    expect(await db.select().from(savedCards)).toHaveLength(1);
    const failed = await db.select().from(payments).where(eq(payments.status, "failed"));
    expect(failed).toHaveLength(3);

    // The last failure email stood in for the "ended" one, so that's logged as sent, not as a claim to take over.
    expect(await db.select().from(billingAlertLog)).toContainEqual(expect.objectContaining({ kind: "ended", sentAt: expect.any(Date) }));
    const before = sent.length;
    await runBillingAlerts(db, send, { now: at(4 * DAY) });
    expect(sent).toHaveLength(before);
    await runAutoRenewals(db, paystack, send, { now: at(5 * DAY) });
    expect(charges).toHaveLength(3);
  });

  /** Declines all three attempts, sending the last failure email with `lastSend`. */
  async function declineThrice(lastSend: SendEmail) {
    await pay();
    const { paystack } = fakePaystack([0, 1, 2].map(() => ({ status: "failed", gatewayResponse: "Do Not Honor" })));
    await runAutoRenewals(db, paystack, inbox().send, { now: at(-HOUR) });
    await runAutoRenewals(db, paystack, inbox().send, { now: at(DAY) });
    return runAutoRenewals(db, paystack, lastSend, { now: at(3 * DAY) });
  }

  it("leaves the \"ended\" email to the billing job if the last failure email can't be sent", async () => {
    const third = await declineThrice(async () => {
      throw new Error("SMTP down");
    });
    expect(third.declined[0]).toMatchObject({ attempt: 3, renewalOff: true });
    expect(third.failed).toEqual([{ orgId, error: "The renewal failure email: SMTP down" }]);
    expect(await db.select().from(billingAlertLog)).toContainEqual(expect.objectContaining({ kind: "ended", sentAt: null }));

    const { sent, send } = inbox();
    expect((await runBillingAlerts(db, send, { now: at(3 * DAY) })).sent).toEqual([{ orgId, kind: "ended", to: ["owner@sunrise.ke"] }]);
    expect(sent).toHaveLength(1);
  });

  it("takes over an \"ended\" claim a billing run left, so the billing job doesn't send it again", async () => {
    await pay();
    const { paystack } = fakePaystack([0, 1, 2].map(() => ({ status: "failed", gatewayResponse: "Do Not Honor" })));
    await runAutoRenewals(db, paystack, inbox().send, { now: at(-HOUR) });
    await runAutoRenewals(db, paystack, inbox().send, { now: at(DAY) });
    // A billing run claimed the "ended" email and died before sending it. The decline stamps its claim with the real clock.
    await db.insert(billingAlertLog).values({
      orgId,
      kind: "ended",
      endsAt: ends,
      recipients: ["owner@sunrise.ke"],
      claimedAt: new Date(Date.now() - CLAIM_LEASE_MS - 60_000),
      sentAt: null,
    });

    const third = await runAutoRenewals(db, paystack, inbox().send, { now: at(3 * DAY) });
    expect(third.failed).toEqual([]);
    expect(await db.select().from(billingAlertLog)).toContainEqual(
      expect.objectContaining({ kind: "ended", recipients: ["owner@sunrise.ke"], sentAt: expect.any(Date) }),
    );
    const { sent, send } = inbox();
    expect((await runBillingAlerts(db, send, { now: at(4 * DAY) })).sent).toEqual([]);
    expect(sent).toEqual([]);
  });

  it("records only the owners the last failure email reached, and reports the rest", async () => {
    const [u] = await db
      .insert(users)
      .values({ email: "bursar@sunrise.ke", name: "Bursar", passwordHash: "x", emailVerifiedAt: t0 })
      .returning();
    await db.insert(memberships).values({ userId: u.id, orgId, role: "owner" });

    const third = await declineThrice(async () => ({ rejected: ["bursar@sunrise.ke"] }));
    expect(third.failed).toEqual([
      { orgId, error: "The renewal failure email: The mail server rejected bursar@sunrise.ke; the others were sent the email." },
    ]);
    expect(await db.select().from(billingAlertLog)).toContainEqual(
      expect.objectContaining({ kind: "ended", recipients: ["owner@sunrise.ke"], sentAt: expect.any(Date) }),
    );
  });

  it("treats Paystack refusing the charge as a decline", async () => {
    await pay();
    const { paystack } = fakePaystack([new PaystackError("refused", 400, "Invalid authorization code")]);
    const r = await runAutoRenewals(db, paystack, inbox().send, { now: at(-HOUR) });
    expect(r.declined[0]).toMatchObject({ attempt: 1, reason: "Invalid authorization code" });
    expect(r.failed).toEqual([]);
  });

  it("treats a bad key or rate limiting as an error in the job, not a decline", async () => {
    await pay();
    const { paystack, charges } = fakePaystack(
      [new PaystackError("bad key", 401, "Invalid key")],
      [new PaystackError("not found", 400, "Transaction reference not found")],
    );
    const { sent, send } = inbox();
    const first = await runAutoRenewals(db, paystack, send, { now: at(-HOUR) });
    expect(first.declined).toEqual([]);
    expect(first.failed).toEqual([{ orgId, error: "bad key" }]);
    expect(sent).toEqual([]);
    expect((await org()).autoRenewInterval).toBe("month");

    // Once the key is fixed, the attempt Paystack never saw is made again.
    const second = await runAutoRenewals(db, paystack, send, { now: at(-HOUR / 2) });
    expect(second.renewed).toHaveLength(1);
    expect(charges.map((c) => c.reference)).toEqual([renewalReference(orgId, ends, 1), renewalReference(orgId, ends, 1)]);
  });

  it("doesn't take a charge another run has just made for a lost one", async () => {
    await pay();
    const { paystack, charges } = fakePaystack(
      [new Error("socket hang up")],
      [new PaystackError("not found", 400, "Transaction reference not found")],
    );
    await runAutoRenewals(db, paystack, inbox().send, { now: at(-HOUR) });
    const r = await runAutoRenewals(db, paystack, inbox().send, { now: at(-HOUR + 60_000) });
    expect(r.pending).toEqual([{ orgId, reference: renewalReference(orgId, ends, 1) }]);
    expect(charges).toHaveLength(1);
    const [p] = await db.select().from(payments).where(eq(payments.reference, renewalReference(orgId, ends, 1)));
    expect(p.status).toBe("pending");
  });

  it("doesn't charge if the organisation is deleted after the claim", async () => {
    await pay();
    const { paystack, charges } = fakePaystack();
    // Transaction 1 claims the attempt; 2 makes the charge.
    const racing = beforeTransaction(2, () => deleteOrganization(db, { orgId, actorId: ownerId }, at(-HOUR)));
    const r = await runAutoRenewals(racing, paystack, inbox().send, { now: at(-HOUR) });
    expect(r).toMatchObject({ renewed: [], declined: [], failed: [] });
    expect(charges).toEqual([]);
    expect(await db.select().from(payments).where(eq(payments.status, "pending"))).toEqual([]);
  });

  it("doesn't charge a card removed after the claim, and drops the claim", async () => {
    await pay();
    const { paystack, charges } = fakePaystack();
    const by = { id: ownerId, name: "Wanjiku", email: "owner@sunrise.ke" };
    const racing = beforeTransaction(2, () => removeSavedCard(db, null, inbox().send, orgId, by, { now: at(-HOUR) }));
    await runAutoRenewals(racing, paystack, inbox().send, { now: at(-HOUR) });
    expect(charges).toEqual([]);
    expect(await db.select().from(renewalAttempts)).toEqual([]);
    expect(await db.select().from(payments).where(eq(payments.status, "pending"))).toEqual([]);
  });

  it("doesn't charge a card that will have expired", async () => {
    await pay({ authorization: { ...card, expMonth: ends.getUTCMonth(), expYear: ends.getUTCFullYear() } });
    const { paystack, charges } = fakePaystack();
    await runAutoRenewals(db, paystack, inbox().send, { now: at(-HOUR) });
    expect(charges).toEqual([]);
  });

  it("checks a charge it never heard back about before charging again", async () => {
    await pay();
    const { paystack, charges, verified } = fakePaystack([new Error("socket hang up")], [{ status: "success", paidAt: at(-HOUR) }]);
    const { send } = inbox();

    const first = await runAutoRenewals(db, paystack, send, { now: at(-HOUR) });
    expect(first.failed).toEqual([{ orgId, error: "socket hang up" }]);
    const [pending] = await db.select().from(payments).where(eq(payments.reference, renewalReference(orgId, ends, 1)));
    expect(pending.status).toBe("pending");

    // It went through after all: credited on the next run, without a second charge.
    const second = await runAutoRenewals(db, paystack, send, { now: at(DAY) });
    expect(verified).toEqual([renewalReference(orgId, ends, 1)]);
    expect(second.renewed).toHaveLength(1);
    expect(charges).toHaveLength(1);
    expect((await org()).paidUntil).toEqual(addPeriod(ends, "month"));
  });

  it("charges again if Paystack never saw the lost charge", async () => {
    await pay();
    const { paystack, charges } = fakePaystack(
      [new Error("socket hang up")],
      [new PaystackError("not found", 400, "Transaction reference not found")],
    );
    await runAutoRenewals(db, paystack, inbox().send, { now: at(-HOUR) });
    const r = await runAutoRenewals(db, paystack, inbox().send, { now: at(-HOUR / 2) });
    expect(r.renewed).toHaveLength(1);
    expect(charges.map((c) => c.reference)).toEqual([renewalReference(orgId, ends, 1), renewalReference(orgId, ends, 1)]);
  });

  it("waits while a charge is still processing", async () => {
    await pay();
    const { paystack, charges } = fakePaystack([{ status: "pending" }], [{ status: "pending" }]);
    const first = await runAutoRenewals(db, paystack, inbox().send, { now: at(-HOUR) });
    expect(first.pending).toHaveLength(1);
    const second = await runAutoRenewals(db, paystack, inbox().send, { now: at(DAY) });
    expect(second.pending).toHaveLength(1);
    expect(charges).toHaveLength(1);
  });
});

describe("settling a charge after renewal has stopped", () => {
  const by = { id: "", name: "Wanjiku", email: "owner@sunrise.ke" };
  const quiet: SendEmail = async () => {};
  const reference = () => renewalReference(orgId, ends, 1);
  const charge = async () => (await db.select().from(payments).where(eq(payments.reference, reference())))[0];

  /** Leaves the first renewal charge pending, as Paystack reports it. */
  async function leavePending(verifies: Parameters<typeof fakePaystack>[1]) {
    await pay();
    by.id = ownerId;
    const fake = fakePaystack([{ status: "pending" }], verifies);
    await runAutoRenewals(db, fake.paystack, quiet, { now: at(-HOUR) });
    expect((await charge()).status).toBe("pending");
    return fake;
  }

  it("credits it if renewal was turned off, and leaves renewal off", async () => {
    const { paystack, charges } = await leavePending([{ status: "success", paidAt: at(-HOUR) }]);
    await setAutoRenew(db, quiet, orgId, null, by, { now: at(-HOUR / 2) });
    const r = await runAutoRenewals(db, paystack, quiet, { now: at(DAY) });
    expect(r.renewed).toHaveLength(1);
    expect((await charge()).status).toBe("succeeded");
    expect(await org()).toMatchObject({ autoRenewInterval: null, paidUntil: addPeriod(ends, "month") });
    expect(charges).toHaveLength(1);
  });

  it.each([
    ["from the end of the period if it's settled while renewals are still tried", 3 * DAY, ends],
    ["from when it's settled if that's much later, so the time paid for isn't already gone", 37 * DAY, at(37 * DAY)],
  ])("credits it %s", async (_, settledAt, from) => {
    const { paystack } = await leavePending([{ status: "success", paidAt: at(-HOUR) }]);
    await setAutoRenew(db, quiet, orgId, null, by, { now: at(-HOUR / 2) });
    await runAutoRenewals(db, paystack, quiet, { now: at(settledAt) });
    expect(await charge()).toMatchObject({ status: "succeeded", paidAt: at(-HOUR), periodStart: from });
    expect((await org()).paidUntil).toEqual(addPeriod(from, "month"));
  });

  it("credits it if the card was removed", async () => {
    const { paystack, charges } = await leavePending([{ status: "success", paidAt: at(-HOUR) }]);
    await removeSavedCard(db, null, quiet, orgId, by, { now: at(-HOUR / 2) });
    const r = await runAutoRenewals(db, paystack, quiet, { now: at(DAY) });
    expect(r.renewed).toHaveLength(1);
    expect((await org()).paidUntil).toEqual(addPeriod(ends, "month"));
    expect(charges).toHaveLength(1);
  });

  it("credits it if someone paid for the period meanwhile", async () => {
    const { paystack, charges } = await leavePending([{ status: "success", paidAt: at(-HOUR) }]);
    const paidUntil = addPeriod(ends, "month");
    await db.update(organizations).set({ paidUntil }).where(eq(organizations.id, orgId));
    const r = await runAutoRenewals(db, paystack, quiet, { now: at(DAY) });
    expect(r.renewed).toHaveLength(1);
    expect((await org()).paidUntil).toEqual(addPeriod(paidUntil, "month"));
    expect(charges).toHaveLength(1);
  });

  it("marks it failed without promising another try, and leaves the billing job to say access ended", async () => {
    const { paystack, charges } = await leavePending([{ status: "failed" }]);
    await setAutoRenew(db, quiet, orgId, null, by, { now: at(-HOUR / 2) });
    const { sent, send } = inbox();
    const r = await runAutoRenewals(db, paystack, send, { now: at(DAY) });
    expect(r).toMatchObject({ declined: [{ orgId, attempt: 1, renewalOff: false }], failed: [] });
    expect((await charge()).status).toBe("failed");
    expect(sent).toEqual([]);
    expect(charges).toHaveLength(1);
    expect((await runBillingAlerts(db, send, { now: at(DAY) })).sent).toMatchObject([{ orgId, kind: "ended" }]);
    // Settled, so it isn't looked at again.
    expect((await runAutoRenewals(db, paystack, send, { now: at(DAY + HOUR) })).checked).toBe(0);
  });

  it("marks it failed without an email if someone paid for the period meanwhile, keeping renewal on", async () => {
    const { paystack } = await leavePending([{ status: "failed" }]);
    await db.update(organizations).set({ paidUntil: addPeriod(ends, "month") }).where(eq(organizations.id, orgId));
    const { sent, send } = inbox();
    await runAutoRenewals(db, paystack, send, { now: at(DAY) });
    expect((await charge()).status).toBe("failed");
    expect(sent).toEqual([]);
    expect((await org()).autoRenewInterval).toBe("month");
  });

  it("forgets it if Paystack never saw it, without charging again", async () => {
    const { paystack, charges } = await leavePending([new PaystackError("not found", 404, "Transaction reference not found")]);
    await removeSavedCard(db, null, quiet, orgId, by, { now: at(-HOUR / 2) });
    const r = await runAutoRenewals(db, paystack, quiet, { now: at(DAY) });
    expect(r).toMatchObject({ checked: 1, pending: [], failed: [] });
    expect(await charge()).toBeUndefined();
    expect(charges).toHaveLength(1);
  });

  const neverSeen = () => new PaystackError("not found", 404, "Transaction reference not found");

  it.each([8, 20])("turns renewal off if Paystack never saw it and it's too late to charge again, and the billing job says so (day %i)", async (day) => {
    const { paystack, charges } = await leavePending([neverSeen()]);
    const { sent, send } = inbox();
    const r = await runAutoRenewals(db, paystack, send, { now: at(day * DAY) });
    expect(r).toMatchObject({ checked: 1, pending: [], failed: [] });
    expect(await charge()).toBeUndefined();
    expect((await org()).autoRenewInterval).toBeNull();
    expect(charges).toHaveLength(1);
    expect(sent).toEqual([]);
    await runBillingAlerts(db, send, { now: at(day * DAY) });
    await runBillingAlerts(db, send, { now: at(day * DAY + HOUR) });
    expect(sent.map((m) => m.subject)).toEqual(["Sunrise Academy: your Kinga subscription has ended"]);
  });

  it("keeps renewal on if Paystack never saw it but the period has been paid for since", async () => {
    const { paystack } = await leavePending([neverSeen()]);
    await db.update(organizations).set({ paidUntil: addPeriod(ends, "month") }).where(eq(organizations.id, orgId));
    await runAutoRenewals(db, paystack, quiet, { now: at(8 * DAY) });
    expect(await charge()).toBeUndefined();
    expect((await org()).autoRenewInterval).toBe("month");
    expect((await db.select().from(billingAlertLog)).map((l) => l.kind)).not.toContain("ended");
  });

  it("turns renewal off and says so if it fails once it's too late to try again", async () => {
    const { paystack, charges } = await leavePending([{ status: "failed" }]);
    const { sent, send } = inbox();
    const r = await runAutoRenewals(db, paystack, send, { now: at(8 * DAY) });
    expect(r.declined).toMatchObject([{ attempt: 1, renewalOff: true }]);
    expect(sent.map((m) => m.subject)).toEqual(["Sunrise Academy: your Kinga subscription has ended"]);
    expect((await org()).autoRenewInterval).toBeNull();
    expect(charges).toHaveLength(1);
  });

  it("keeps a charge past the clean-up of unpaid checkouts until its outcome is known, then credits it", async () => {
    const { paystack } = await leavePending([new Error("Paystack is down"), { status: "success", paidAt: at(-HOUR) }]);
    const old = at(PENDING_PAYMENT_KEEP_MS + DAY);
    // The cleanup goes by when the payment was recorded, which the claim leaves to the database's clock.
    await db.update(payments).set({ createdAt: at(-HOUR) }).where(eq(payments.reference, reference()));
    expect((await runAutoRenewals(db, paystack, quiet, { now: old })).failed).toEqual([{ orgId, error: "Paystack is down" }]);
    await prunePayments(db, old);
    expect((await charge()).status).toBe("pending");
    const { id } = await charge();
    const r = await runAutoRenewals(db, paystack, quiet, { now: new Date(old.getTime() + HOUR) });
    expect(r.renewed).toContainEqual({ orgId, paymentId: id });
    expect((await charge()).status).toBe("succeeded");
  });

  it("clears a charge that failed once it's old enough", async () => {
    const { paystack } = await leavePending([{ status: "failed" }]);
    const old = at(PENDING_PAYMENT_KEEP_MS + DAY);
    await db.update(payments).set({ createdAt: at(-HOUR) }).where(eq(payments.reference, reference()));
    await runAutoRenewals(db, paystack, quiet, { now: old });
    await prunePayments(db, old);
    expect(await charge()).toBeUndefined();
  });

  it("keeps trying to say access ended, however long ago, until the email goes", async () => {
    const { paystack } = await leavePending([{ status: "failed" }]);
    const down: SendEmail = async () => {
      throw new Error("SMTP down");
    };
    const r = await runAutoRenewals(db, paystack, down, { now: at(20 * DAY) });
    expect(r.failed).toEqual([{ orgId, error: "The renewal failure email: SMTP down" }]);
    // The billing job fails too, and still has it to send at its next run.
    expect((await runBillingAlerts(db, down, { now: at(20 * DAY) })).failed).toEqual([{ orgId, error: "SMTP down" }]);
    const { sent, send } = inbox();
    expect((await runBillingAlerts(db, send, { now: at(20 * DAY + HOUR) })).sent).toEqual([{ orgId, kind: "ended", to: ["owner@sunrise.ke"] }]);
    expect((await runBillingAlerts(db, send, { now: at(20 * DAY + 2 * HOUR) })).sent).toEqual([]);
    expect(sent).toHaveLength(1);
  });

  it("sends the late notice once an owner confirms their address, if none had when the charge failed", async () => {
    const { paystack } = await leavePending([{ status: "failed" }]);
    const confirm = (emailVerifiedAt: Date | null) => db.update(users).set({ emailVerifiedAt }).where(eq(users.id, ownerId));
    await confirm(null);
    const { sent, send } = inbox();
    await runAutoRenewals(db, paystack, send, { now: at(20 * DAY) });
    await runBillingAlerts(db, send, { now: at(20 * DAY) });
    expect(sent).toEqual([]);
    await confirm(at(20 * DAY));
    await runBillingAlerts(db, send, { now: at(20 * DAY + HOUR) });
    await runBillingAlerts(db, send, { now: at(20 * DAY + 2 * HOUR) });
    expect(sent.map((m) => m.subject)).toEqual(["Sunrise Academy: your Kinga subscription has ended"]);
  });

  it("sends the late notice if the run died before sending it, once its claim has expired", async () => {
    await pay();
    await db.update(organizations).set({ autoRenewInterval: null }).where(eq(organizations.id, orgId));
    const claimedAt = at(20 * DAY);
    await db.insert(billingAlertLog).values({ orgId, kind: "ended", endsAt: ends, recipients: ["owner@sunrise.ke"], claimedAt, sentAt: null });
    const { sent, send } = inbox();
    await runBillingAlerts(db, send, { now: new Date(claimedAt.getTime() + CLAIM_LEASE_MS - 1) });
    expect(sent).toEqual([]);
    await runBillingAlerts(db, send, { now: new Date(claimedAt.getTime() + CLAIM_LEASE_MS + 1) });
    expect(sent.map((m) => m.subject)).toEqual(["Sunrise Academy: your Kinga subscription has ended"]);
  });

  it("drops the late notice if someone pays before it can be sent", async () => {
    const { paystack } = await leavePending([{ status: "failed" }]);
    await runAutoRenewals(db, paystack, async () => Promise.reject(new Error("SMTP down")), { now: at(20 * DAY) });
    await db.update(organizations).set({ paidUntil: at(50 * DAY) }).where(eq(organizations.id, orgId));
    const { sent, send } = inbox();
    await runBillingAlerts(db, send, { now: at(20 * DAY + HOUR) });
    expect(sent).toEqual([]);
  });

  it("doesn't say access has ended if someone pays just before the email goes", async () => {
    const { paystack } = await leavePending([{ status: "failed" }]);
    const { sent, send } = inbox();
    // The payment lands once the decline is saved, as its email is about to go.
    const racing = new Proxy(db, {
      get(target, prop, receiver) {
        if (prop !== "transaction") return Reflect.get(target, prop, receiver);
        return async (...args: Parameters<Db["transaction"]>) => {
          const done = await target.transaction(...args);
          await target.update(organizations).set({ paidUntil: addPeriod(ends, "month") }).where(eq(organizations.id, orgId));
          return done;
        };
      },
    });
    const r = await runAutoRenewals(racing, paystack, send, { now: at(8 * DAY) });
    expect(r).toMatchObject({ declined: [{ orgId, renewalOff: true }], failed: [] });
    expect(sent).toEqual([]);
  });

  it("doesn't email someone who stops being an owner just before the email goes", async () => {
    const { paystack } = await leavePending([{ status: "failed" }]);
    const { sent, send } = inbox();
    // Their role changes once the decline is saved, as its email is about to go.
    const racing = new Proxy(db, {
      get(target, prop, receiver) {
        if (prop !== "transaction") return Reflect.get(target, prop, receiver);
        return async (...args: Parameters<Db["transaction"]>) => {
          const done = await target.transaction(...args);
          await target.update(memberships).set({ role: "admin" }).where(eq(memberships.orgId, orgId));
          return done;
        };
      },
    });
    const r = await runAutoRenewals(racing, paystack, send, { now: at(8 * DAY) });
    expect(r).toMatchObject({ declined: [{ orgId, renewalOff: true }], failed: [] });
    expect(sent).toEqual([]);
  });
});

describe("billing emails with renewal on", () => {
  it("announces the charge instead of asking for payment", async () => {
    await pay();
    expect(dueBillingAlert(await org(), at(-2 * DAY), true)).toBe("renewal_notice");
    expect(dueBillingAlert(await org(), at(DAY), true)).toBeNull();

    const { sent, send } = inbox();
    await runBillingAlerts(db, send, { now: at(-2 * DAY), appUrl: "https://kinga.test" });
    expect(sent[0].subject).toMatch(/^Sunrise Academy: your Kinga subscription renews on /);
    expect(sent[0].text).toContain("We'll charge KSh 3,000 to the Visa ending 4242 for another month");
    const log = await db.select().from(billingAlertLog);
    expect(log.map((l) => l.kind)).toEqual(["renewal_notice"]);
  });

  it("warns that an expiring card can't be charged", async () => {
    await pay({ authorization: { ...card, expMonth: ends.getUTCMonth(), expYear: ends.getUTCFullYear() } });
    const { sent, send } = inbox();
    await runBillingAlerts(db, send, { now: at(-2 * DAY) });
    expect(sent[0].subject).toMatch(/ends on/);
    expect(sent[0].text).toContain("the Visa ending 4242 expires before then");
  });
});

describe("changing renewal", () => {
  const by = { get id() { return ownerId; }, name: "Wanjiku", email: "owner@sunrise.ke" };

  it("switches interval quietly, and emails owners when it's turned off", async () => {
    await pay();
    const { sent, send } = inbox();
    expect(await setAutoRenew(db, send, orgId, "year", by, { now: t0 })).toEqual({ ok: true });
    expect((await org()).autoRenewInterval).toBe("year");
    expect(sent).toEqual([]);

    expect(await setAutoRenew(db, send, orgId, null, by, { now: t0 })).toEqual({ ok: true });
    expect((await org()).autoRenewInterval).toBeNull();
    expect(sent[0].subject).toBe("Sunrise Academy: Kinga won't renew automatically");
    expect(sent[0].text).toContain("Wanjiku (owner@sunrise.ke) turned automatic renewal off.");

    const logged = await db.select({ actorName: activityLog.actorName, summary: activityLog.summary }).from(activityLog);
    expect(logged).toEqual(
      expect.arrayContaining([
        { actorName: "Wanjiku", summary: "switched automatic renewal from monthly to annual" },
        { actorName: "Wanjiku", summary: "turned automatic renewal off" },
      ]),
    );
  });

  it("can't turn renewal on without a card that will still work", async () => {
    const { send } = inbox();
    expect(await setAutoRenew(db, send, orgId, "month", by)).toMatchObject({ error: expect.stringMatching(/no saved card/) });
    await pay({ authorization: { ...card, expMonth: 1, expYear: 2026 } });
    await setAutoRenew(db, send, orgId, null, by, { now: t0 });
    expect(await setAutoRenew(db, send, orgId, "month", by, { now: t0 })).toMatchObject({ error: expect.stringMatching(/expires/) });
  });

  it("can't turn renewal back on once no charge is left for the ended period", async () => {
    await pay();
    const declines = Array.from({ length: 3 }, () => ({ status: "failed" as const, gatewayResponse: "Insufficient Funds" }));
    const { paystack } = fakePaystack(declines);
    const { send } = inbox();
    await runAutoRenewals(db, paystack, send, { now: at(-HOUR) });
    await runAutoRenewals(db, paystack, send, { now: at(DAY) });

    // Turned off and on between attempts: the last attempt is still to come.
    await setAutoRenew(db, send, orgId, null, by, { now: at(2 * DAY) });
    expect(await setAutoRenew(db, send, orgId, "month", by, { now: at(2 * DAY) })).toEqual({ ok: true });

    await runAutoRenewals(db, paystack, send, { now: at(3 * DAY) });
    expect((await org()).autoRenewInterval).toBeNull();
    expect(await setAutoRenew(db, send, orgId, "month", by, { now: at(4 * DAY) })).toMatchObject({
      error: expect.stringMatching(/can't be renewed automatically/),
    });
  });

  it("can't turn renewal on too long after the period ended", async () => {
    await pay();
    const { send } = inbox();
    await setAutoRenew(db, send, orgId, null, by, { now: t0 });
    expect(await setAutoRenew(db, send, orgId, "month", by, { now: at(8 * DAY) })).toMatchObject({
      error: expect.stringMatching(/can't be renewed automatically/),
    });
  });

  it("removes the card here and on Paystack, turning renewal off", async () => {
    await pay();
    const { paystack, deactivated } = fakePaystack();
    const { sent, send } = inbox();
    expect(await removeSavedCard(db, paystack, send, orgId, by, { now: t0 })).toEqual({ ok: true });
    expect(deactivated).toEqual(["AUTH_abc123"]);
    expect(await db.select({ summary: activityLog.summary }).from(activityLog)).toEqual([{ summary: "removed the saved Visa ending 4242" }]);
    expect(await db.select().from(savedCards)).toEqual([]);
    expect((await org()).autoRenewInterval).toBeNull();
    expect(sent[0].text).toContain("removed the saved Visa ending 4242, which turns automatic renewal off");
    expect(await removeSavedCard(db, paystack, send, orgId, by)).toMatchObject({ error: expect.any(String) });
  });
});

describe("forgetting every saved card after a leak", () => {
  const reason = "a security incident at our hosting provider";

  /** A second organisation with a card, so one card's failure can be seen not to stop the other. */
  async function secondOrg() {
    const [o] = await db
      .insert(organizations)
      .values({ name: "Mwangi Clinic", sector: "health", size: "micro_small", trialEndsAt: trialEnd, autoRenewInterval: "year" })
      .returning({ id: organizations.id });
    const [u] = await db
      .insert(users)
      .values({ email: "owner@mwangi.ke", name: "Otieno", passwordHash: "x", emailVerifiedAt: t0 })
      .returning({ id: users.id });
    await db.insert(memberships).values({ orgId: o.id, userId: u.id, role: "owner" });
    await db
      .insert(savedCards)
      .values({ orgId: o.id, authorizationCode: "AUTH_clinic", email: "owner@mwangi.ke", brand: "mastercard", last4: "1111" });
    return o.id;
  }

  /** An organisation whose checkout credits while the run is going, saving a card and turning renewal on. */
  async function creditedOrg(n: number) {
    const [o] = await db
      .insert(organizations)
      .values({ name: `Late Checkout ${n}`, sector: "retail", size: "micro_small", trialEndsAt: trialEnd, autoRenewInterval: "month" })
      .returning({ id: organizations.id });
    const [u] = await db
      .insert(users)
      .values({ email: `owner${n}@late.ke`, name: "Njeri", passwordHash: "x", emailVerifiedAt: t0 })
      .returning({ id: users.id });
    await db.insert(memberships).values({ orgId: o.id, userId: u.id, role: "owner" });
    await db
      .insert(savedCards)
      .values({ orgId: o.id, authorizationCode: `AUTH_late${n}`, email: `owner${n}@late.ke`, brand: "visa", last4: String(1000 + n) });
    return o.id;
  }

  it("deactivates each card, forgets it, turns renewal off and tells the owners", async () => {
    await pay();
    const otherId = await secondOrg();
    const { paystack, deactivated } = fakePaystack();
    const { sent, send } = inbox();

    const result = await deauthorizeSavedCards(db, paystack, send, { reason, now: t0 });

    expect(deactivated).toEqual(["AUTH_abc123", "AUTH_clinic"]);
    expect(result.failed).toEqual([]);
    expect(result.removed).toEqual([
      { orgId, orgName: "Sunrise Academy", card: "Visa ending 4242" },
      { orgId: otherId, orgName: "Mwangi Clinic", card: "Mastercard ending 1111" },
    ]);
    expect(await db.select().from(savedCards)).toEqual([]);
    expect((await org()).autoRenewInterval).toBeNull();
    expect(await db.select({ actorId: activityLog.actorId, actorName: activityLog.actorName, summary: activityLog.summary }).from(activityLog)).toEqual([
      { actorId: null, actorName: "Kinga", summary: `turned automatic renewal off after ${reason}` },
      { actorId: null, actorName: "Kinga", summary: `removed the saved Visa ending 4242 after ${reason}` },
      { actorId: null, actorName: "Kinga", summary: `turned automatic renewal off after ${reason}` },
      { actorId: null, actorName: "Kinga", summary: `removed the saved Mastercard ending 1111 after ${reason}` },
    ]);
    expect(sent.map((m) => m.to)).toEqual([["owner@sunrise.ke"], ["owner@mwangi.ke"]]);
    expect(sent[0].text).toContain(`We've removed the saved Visa ending 4242 after ${reason}`);
    expect(sent[0].text).toContain("That turns automatic renewal off.");

    // Nothing left to do on a second run.
    expect(await deauthorizeSavedCards(db, paystack, send, { reason, now: t0 })).toEqual({ removed: [], failed: [], unnotified: [] });
  });

  it("leaves a card Paystack refuses, with renewal already off, and forgets it when forced", async () => {
    await pay();
    const otherId = await secondOrg();
    const { paystack, deactivated } = fakePaystack();
    const refusing: Paystack = {
      ...paystack,
      async deactivateAuthorization(code) {
        // The message the real client builds, which is what the operator sees.
        if (code === "AUTH_abc123") {
          throw new PaystackError("Paystack /customer/deactivate_authorization failed (400): Authorization code not found", 400, "Authorization code not found");
        }
        return paystack.deactivateAuthorization(code);
      },
    };
    const { sent, send } = inbox();

    const result = await deauthorizeSavedCards(db, refusing, send, { reason, now: t0 });

    // The other organisation's card still went.
    expect(result.removed).toEqual([{ orgId: otherId, orgName: "Mwangi Clinic", card: "Mastercard ending 1111" }]);
    expect(result.failed).toEqual([
      { orgId, orgName: "Sunrise Academy", card: "Visa ending 4242", error: expect.stringContaining("Authorization code not found") },
    ]);
    // Kept, so the code isn't lost while the card is still chargeable — but no longer renewing.
    expect(await db.select({ code: savedCards.authorizationCode }).from(savedCards)).toEqual([{ code: "AUTH_abc123" }]);
    expect((await org()).autoRenewInterval).toBeNull();
    // The history shows renewal went off, though the card stayed.
    expect(
      await db.select({ summary: activityLog.summary }).from(activityLog).where(eq(activityLog.orgId, orgId)),
    ).toEqual([{ summary: `turned automatic renewal off after ${reason}` }]);
    expect(sent.map((m) => m.to)).toEqual([["owner@mwangi.ke"]]);

    const forced = await deauthorizeSavedCards(db, refusing, send, { reason, force: true, now: t0 });
    expect(forced.removed).toEqual([{ orgId, orgName: "Sunrise Academy", card: "Visa ending 4242" }]);
    expect(await db.select().from(savedCards)).toEqual([]);
    expect(deactivated).toEqual(["AUTH_clinic"]);
  });

  it("comes back for a card saved while it was running", async () => {
    await pay();
    const { paystack, deactivated } = fakePaystack();
    let lateId = "";
    const crediting: Paystack = {
      ...paystack,
      async deactivateAuthorization(code) {
        if (code === "AUTH_abc123") lateId = await creditedOrg(1);
        return paystack.deactivateAuthorization(code);
      },
    };
    const { sent, send } = inbox();

    const result = await deauthorizeSavedCards(db, crediting, send, { reason, now: t0 });

    expect(deactivated).toEqual(["AUTH_abc123", "AUTH_late1"]);
    expect(result.failed).toEqual([]);
    expect(result.removed).toEqual([
      { orgId, orgName: "Sunrise Academy", card: "Visa ending 4242" },
      { orgId: lateId, orgName: "Late Checkout 1", card: "Visa ending 1001" },
    ]);
    expect(await db.select().from(savedCards)).toEqual([]);
    expect(sent.map((m) => m.to)).toEqual([["owner@sunrise.ke"], ["owner1@late.ke"]]);
  });

  it("deactivates a card a checkout puts in place of the one it is forgetting", async () => {
    await pay();
    const { paystack, deactivated } = fakePaystack();
    const replacing: Paystack = {
      ...paystack,
      async deactivateAuthorization(code) {
        // The same row, with a new code, and renewal back on.
        if (code === "AUTH_abc123") await pay({ authorization: { ...card, code: "AUTH_new", last4: "5555" } });
        return paystack.deactivateAuthorization(code);
      },
    };
    const { sent, send } = inbox();

    const result = await deauthorizeSavedCards(db, replacing, send, { reason, now: t0 });

    expect(deactivated).toEqual(["AUTH_abc123", "AUTH_new"]);
    expect(result.failed).toEqual([]);
    expect(result.removed).toEqual([
      { orgId, orgName: "Sunrise Academy", card: "Visa ending 4242" },
      { orgId, orgName: "Sunrise Academy", card: "Visa ending 5555" },
    ]);
    expect(await db.select().from(savedCards)).toEqual([]);
    expect((await org()).autoRenewInterval).toBeNull();
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toContain("Visa ending 5555");
  });

  it("keeps renewal off if an owner turns it back on before the card goes", async () => {
    await pay();
    const { paystack } = fakePaystack();
    const { send } = inbox();
    const owner = { id: ownerId, name: "Wanjiku", email: "owner@sunrise.ke" };
    // Between turning renewal off and deleting the card, while the card is still there to renew with.
    const racing = beforeTransaction(2, async () => {
      expect(await setAutoRenew(db, send, orgId, "month", owner, { now: t0 })).toEqual({ ok: true });
    });

    await deauthorizeSavedCards(racing, paystack, send, { reason, now: t0 });

    expect(await db.select().from(savedCards)).toEqual([]);
    expect((await org()).autoRenewInterval).toBeNull();
  });

  it("reports owners it couldn't email, as a later run won't", async () => {
    await pay();
    const otherId = await secondOrg();
    const { paystack } = fakePaystack();
    const { sent, send } = inbox();
    const flaky = async (m: EmailMessage) => {
      if (m.to.includes("owner@sunrise.ke")) throw new Error("SMTP connection refused");
      return send(m);
    };

    const result = await deauthorizeSavedCards(db, paystack, flaky, { reason, now: t0 });

    expect(result.removed.map((r) => r.orgId)).toEqual([orgId, otherId]);
    expect(result.failed).toEqual([]);
    expect(result.unnotified).toEqual([
      { orgId, orgName: "Sunrise Academy", card: "Visa ending 4242", error: "SMTP connection refused" },
    ]);
    expect(sent.map((m) => m.to)).toEqual([["owner@mwangi.ke"]]);
  });

  it("reports owners the mail server turned away", async () => {
    await pay();
    const [u] = await db
      .insert(users)
      .values({ email: "bursar@sunrise.ke", name: "Bursar", passwordHash: "x", emailVerifiedAt: t0 })
      .returning();
    await db.insert(memberships).values({ userId: u.id, orgId, role: "owner" });
    const { paystack } = fakePaystack();

    const result = await deauthorizeSavedCards(db, paystack, async () => ({ rejected: ["bursar@sunrise.ke"] }), { reason, now: t0 });

    expect(result.unnotified).toEqual([
      {
        orgId,
        orgName: "Sunrise Academy",
        card: "Visa ending 4242",
        error: "The mail server rejected bursar@sunrise.ke; the others were sent the email.",
      },
    ]);
  });

  it("carries on with the other cards when one can't be deleted here", async () => {
    await pay();
    const otherId = await secondOrg();
    const { paystack, deactivated } = fakePaystack();
    const { send } = inbox();
    // The second transaction is the one deleting the first card, after Paystack has deactivated it.
    let count = 0;
    const failing = new Proxy(db, {
      get(target, prop, receiver) {
        if (prop !== "transaction") return Reflect.get(target, prop, receiver);
        return async (...args: Parameters<Db["transaction"]>) => {
          if (++count === 2) throw new Error("connection reset");
          return target.transaction(...args);
        };
      },
    });

    const result = await deauthorizeSavedCards(failing, paystack, send, { reason, now: t0 });

    expect(deactivated).toEqual(["AUTH_abc123", "AUTH_clinic"]);
    expect(result.removed).toEqual([{ orgId: otherId, orgName: "Mwangi Clinic", card: "Mastercard ending 1111" }]);
    expect(result.failed).toEqual([{ orgId, orgName: "Sunrise Academy", card: "Visa ending 4242", error: "connection reset" }]);
    expect(await db.select({ code: savedCards.authorizationCode }).from(savedCards)).toEqual([{ code: "AUTH_abc123" }]);
    expect((await org()).autoRenewInterval).toBeNull();
  });

  it("carries on with the other cards when renewal can't be turned off for one", async () => {
    await pay();
    const otherId = await secondOrg();
    const { paystack, deactivated } = fakePaystack();
    const { send } = inbox();
    // The first transaction is the one turning the first organisation's renewal off.
    let count = 0;
    const failing = new Proxy(db, {
      get(target, prop, receiver) {
        if (prop !== "transaction") return Reflect.get(target, prop, receiver);
        return async (...args: Parameters<Db["transaction"]>) => {
          if (++count === 1) throw new Error("connection reset");
          return target.transaction(...args);
        };
      },
    });

    const result = await deauthorizeSavedCards(failing, paystack, send, { reason, now: t0 });

    // Left alone, renewal and all, rather than deactivated with a charge maybe in flight.
    expect(deactivated).toEqual(["AUTH_clinic"]);
    expect(result.removed).toEqual([{ orgId: otherId, orgName: "Mwangi Clinic", card: "Mastercard ending 1111" }]);
    expect(result.failed).toEqual([
      { orgId, orgName: "Sunrise Academy", card: "Visa ending 4242", error: "couldn't turn automatic renewal off: connection reset" },
    ]);
    expect(await db.select({ code: savedCards.authorizationCode }).from(savedCards)).toEqual([{ code: "AUTH_abc123" }]);
    expect((await org()).autoRenewInterval).toBe("month");
  });

  it("stops and reports the card left if checkouts keep saving them", async () => {
    await pay();
    const { paystack } = fakePaystack();
    let n = 0;
    // A checkout credits during every single deactivation, so there is always one more card.
    const endless: Paystack = {
      ...paystack,
      async deactivateAuthorization(code) {
        await creditedOrg(++n);
        return paystack.deactivateAuthorization(code);
      },
    };
    const { send } = inbox();

    const result = await deauthorizeSavedCards(db, endless, send, { reason, now: t0 });

    // Ten passes, each catching the card the one before it saved, and then it gives up.
    expect(result.removed).toHaveLength(10);
    expect(result.removed.at(-1)).toMatchObject({ orgName: "Late Checkout 9", card: "Visa ending 1009" });
    expect(result.failed).toEqual([
      {
        orgId: expect.any(String),
        orgName: "Late Checkout 10",
        card: "Visa ending 1010",
        error: "saved while this was running; run it again",
      },
    ]);
    // The one left over isn't chargeable: renewal went off before it was reported.
    const left = await db.select().from(savedCards);
    expect(left.map((c) => c.authorizationCode)).toEqual(["AUTH_late10"]);
    const [leftOrg] = await db.select().from(organizations).where(eq(organizations.id, left[0].orgId));
    expect(leftOrg.autoRenewInterval).toBeNull();
  });

  it("doesn't charge a card it is in the middle of forgetting", async () => {
    await pay();
    const { paystack, charges } = fakePaystack();
    const { send } = inbox();
    // Renewal is turned off before the card goes, so the claimed charge is dropped.
    const racing = beforeTransaction(2, () => deauthorizeSavedCards(db, paystack, send, { reason, now: at(-HOUR) }));
    await runAutoRenewals(racing, paystack, send, { now: at(-HOUR) });
    expect(charges).toEqual([]);
    expect(await db.select().from(savedCards)).toEqual([]);
    expect(await db.select().from(renewalAttempts)).toEqual([]);
    expect(await db.select().from(payments).where(eq(payments.status, "pending"))).toEqual([]);
  });
});

describe("Paystack client", () => {
  it("reads the card and customer from a transaction, and charges and deactivates cards", async () => {
    const requests: { url: string; body: unknown }[] = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      requests.push({ url, body: JSON.parse(String(init.body ?? "null")) });
      const data = url.endsWith("/deactivate_authorization")
        ? {}
        : {
            reference: "kinga-renew-1",
            status: "success",
            amount: 300_000,
            currency: "KES",
            channel: "card",
            paid_at: "2026-10-05T09:00:00.000Z",
            gateway_response: "Approved",
            customer: { email: "owner@sunrise.ke" },
            authorization: {
              authorization_code: "AUTH_abc123",
              reusable: true,
              channel: "card",
              brand: "visa",
              last4: "4242",
              exp_month: "12",
              exp_year: "2030",
            },
          };
      return new Response(JSON.stringify({ status: true, data }), { status: 200 });
    }) as typeof fetch;
    const paystack = createPaystack("sk_test_x", fetchImpl);

    const txn = await paystack.chargeAuthorization({
      authorizationCode: "AUTH_abc123",
      email: "owner@sunrise.ke",
      amount: 300_000,
      currency: "KES",
      reference: "kinga-renew-1",
      metadata: { orgId: "o" },
    });
    expect(txn).toMatchObject({ status: "success", paused: false, gatewayResponse: "Approved", customerEmail: "owner@sunrise.ke" });
    expect(txn.authorization).toEqual(card);
    expect(requests[0]).toEqual({
      url: "https://api.paystack.co/transaction/charge_authorization",
      body: {
        authorization_code: "AUTH_abc123",
        email: "owner@sunrise.ke",
        amount: 300_000,
        currency: "KES",
        reference: "kinga-renew-1",
        metadata: { orgId: "o" },
      },
    });

    await paystack.deactivateAuthorization("AUTH_abc123");
    expect(requests[1]).toEqual({
      url: "https://api.paystack.co/customer/deactivate_authorization",
      body: { authorization_code: "AUTH_abc123" },
    });
  });
});
