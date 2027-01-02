import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import type { EmailMessage, SendEmail } from "@/lib/email";
import { dueReviews, runReviewReminders } from "@/lib/review-reminders";
import { openTestDb } from "./helpers/db";

const { consentRecords, dpias, interestAssessments, memberships, organizations, policies, processingActivities, processors, reviewReminderLog, sharingRecords, transfers, users } = schema;

let db: Db;
let outbox: EmailMessage[];
let orgId: string;
const send: SendEmail = async (m) => void outbox.push(m);
const at = (day: string, time = "09:00") => new Date(`${day}T${time}:00+03:00`);
const run = (day: string, sender = send, time?: string) => runReviewReminders(db, sender, { now: at(day, time), appUrl: "https://app.test" });

async function addOrg(name = "Sunrise Academy", over: Partial<typeof organizations.$inferInsert> = {}) {
  const [o] = await db
    .insert(organizations)
    .values({ name, sector: "education", size: "micro_small", trialEndsAt: at("2030-01-01"), reminderEmail: "office@sunrise.test", ...over })
    .returning({ id: organizations.id });
  return o.id;
}
const addPolicy = async (title: string, reviewOn: string | null, over: Partial<typeof policies.$inferInsert> = {}) =>
  (await db.insert(policies).values({ orgId, title, kind: "data_protection", approvedOn: "2026-01-01", reviewOn, ...over }).returning({ id: policies.id }))[0].id;
const addDpia = async (over: Partial<typeof dpias.$inferInsert> = {}) =>
  (await db.insert(dpias).values({ orgId, title: "CCTV", description: "x", necessity: "x", approvedOn: "2026-01-10", reviewOn: "2027-12-01", ...over }).returning({ id: dpias.id }))[0].id;
const addActivity = async (over: Partial<typeof processingActivities.$inferInsert> = {}) =>
  (await db.insert(processingActivities).values({ orgId, name: "Hosting", purpose: "x", lawfulBasis: "contract", retentionPeriod: "1 year", crossBorder: true, ...over }).returning({ id: processingActivities.id }))[0].id;
/** Runs `change` once the job has claimed its reviews, before the email goes. */
const afterClaim = (change: () => Promise<unknown>) =>
  new Proxy(db, {
    get(target, prop) {
      const v = Reflect.get(target, prop);
      if (prop !== "transaction") return typeof v === "function" ? v.bind(target) : v;
      return async (work: Parameters<Db["transaction"]>[0]) => {
        const claim = await target.transaction(work);
        await change();
        return claim;
      };
    },
  });
const log = () => db.select().from(reviewReminderLog);

beforeEach(async () => {
  db = await openTestDb();
  outbox = [];
  orgId = await addOrg();
});

describe("dueReviews", () => {
  it("finds every kind of record on its review date, and nothing before", async () => {
    const reviewOn = "2027-01-10";
    await addPolicy("Retention schedule", reviewOn);
    await db.insert(dpias).values({ orgId, title: "CCTV", description: "x", necessity: "x", approvedOn: "2026-01-10", reviewOn });
    await db.insert(processors).values({ orgId, name: "Cloud Ltd", service: "Hosting", contractSignedOn: "2026-01-01", contractReviewOn: reviewOn });
    await db.insert(transfers).values({ orgId, activityId: await addActivity(), recipient: "Cloud Ltd", onwardTerms: "Clause 9", countries: "Ireland", dataSent: "Records", basis: "safeguards", basisDetail: "Contract", evidence: "Shared drive", reviewOn });
    await db.insert(sharingRecords).values({ orgId, activityId: await addActivity(), recipient: "County office", dataShared: "Results", purpose: "Ranking", retention: "1 year", safeguards: "Encrypted", agreementSignedOn: "2026-01-01", agreementRef: "Shared drive", reviewOn });
    await db.insert(consentRecords).values({ orgId, name: "Newsletter", method: "written", wording: "x", evidence: "x", withdrawal: "x", reviewOn });
    await db.insert(interestAssessments).values({ orgId, name: "Alumni", interest: "x", necessity: "x", impact: "x", outcome: "justified", reviewOn });

    expect(await dueReviews(db, "2027-01-09")).toEqual([]);
    expect((await dueReviews(db, reviewOn)).map((r) => r.path.split("/")[1]).sort()).toEqual(["consents", "dpia", "lia", "policies", "processors", "sharing", "transfers"]);
  });

  it("leaves out drafts and records that aren't finished", async () => {
    await addPolicy("Draft", "2027-01-10", { approvedOn: null });
    await db.insert(dpias).values({ orgId, title: "Draft", description: "x", necessity: "x", newRiskFactors: ["cctv"] });
    await db.insert(processors).values({ orgId, name: "No contract", service: "x", contractReviewOn: "2027-01-10" });
    await db.insert(consentRecords).values({ orgId, name: "No proof", method: "written", reviewOn: "2027-01-10" });
    // These have a more pressing step on the dashboard: finish the record, and stop the processing.
    await db.insert(transfers).values({ orgId, activityId: await addActivity(), recipient: "No evidence", countries: "Ireland", dataSent: "Records", basis: "safeguards", basisDetail: "Contract", reviewOn: "2027-01-10" });
    await db.insert(sharingRecords).values({ orgId, recipient: "No agreement", dataShared: "Results", purpose: "Ranking", retention: "1 year", safeguards: "Encrypted", reviewOn: "2027-01-10" });
    await db.insert(sharingRecords).values({ orgId, activityId: await addActivity(), recipient: "No reference", dataShared: "Results", purpose: "Ranking", retention: "1 year", safeguards: "Encrypted", agreementSignedOn: "2026-01-01", reviewOn: "2027-01-10" });
    const activityId = await addActivity({ name: "Alumni", lawfulBasis: "legitimate_interests" });
    await db.insert(interestAssessments).values({ orgId, activityId, name: "Alumni", interest: "x", necessity: "x", impact: "x", outcome: "overridden", reviewOn: "2027-01-10" });
    expect(await dueReviews(db, "2027-02-01")).toEqual([]);
  });

  it("waits for a transfer record of the same organisation before asking to review sharing outside Kenya", async () => {
    const activityId = await addActivity();
    await db.insert(sharingRecords).values({ orgId, activityId, recipient: "Exams Ltd", outsideKenya: true, dataShared: "Results", purpose: "Ranking", retention: "1 year", safeguards: "Encrypted", agreementSignedOn: "2026-01-01", agreementRef: "Shared drive", reviewOn: "2027-01-10" });
    await db.insert(transfers).values({ orgId: await addOrg("Another"), activityId, recipient: "Exams Ltd", countries: "Ireland", basis: "safeguards" });
    expect(await dueReviews(db, "2027-01-10")).toEqual([]);
    await db.insert(transfers).values({ orgId, activityId, recipient: "Exams Ltd", countries: "Ireland", basis: "safeguards" });
    expect((await dueReviews(db, "2027-01-10")).map((r) => r.text)).toEqual(["Review the data sharing with Exams Ltd"]);
  });
});

describe("runReviewReminders", () => {
  it("sends one email for everything due, then nothing until something else is", async () => {
    const id = await addPolicy("Retention schedule", "2027-01-10");
    await addPolicy("Breach plan", "2027-01-08");
    await addPolicy("Privacy policy", "2027-01-20");

    expect((await run("2027-01-10")).sent).toEqual([{ orgId, items: 2, to: ["office@sunrise.test"] }]);
    expect(outbox[0].subject).toBe("Sunrise Academy: 2 reviews are due");
    expect(outbox[0].text).toContain(`- Review your policy: Retention schedule (due 10 Jan 2027)\n  https://app.test/policies/${id}`);
    expect(outbox[0].text.indexOf("Breach plan")).toBeLessThan(outbox[0].text.indexOf("Retention schedule"));
    expect(outbox[0].text).not.toMatch(/Privacy policy|Still waiting/);

    await run("2027-01-10", send, "10:00");
    await run("2027-01-19");
    expect(outbox).toHaveLength(1);

    await run("2027-01-20");
    expect(outbox).toHaveLength(2);
    expect(outbox[1].subject).toBe("Sunrise Academy: a review is due");
    const [now, waiting] = outbox[1].text.split("Still waiting from earlier emails:");
    expect(now).toContain("Privacy policy");
    expect(now).not.toContain("Breach plan");
    expect(waiting).toContain("Breach plan");
    expect(waiting).toContain("Retention schedule");
  });

  it("reminds again when the next review date arrives", async () => {
    const id = await addPolicy("Retention schedule", "2027-01-10");
    await run("2027-01-10");
    await db.update(policies).set({ reviewOn: "2028-01-10" }).where(eq(policies.id, id));
    await run("2027-06-01");
    expect(outbox).toHaveLength(1);
    await run("2028-01-10");
    expect(outbox).toHaveLength(2);
  });

  it("sends at most one email a day, by the date in Kenya", async () => {
    await addPolicy("Retention schedule", "2027-01-10");
    await run("2027-01-10", send, "00:30");
    await db.insert(dpias).values({ orgId, title: "CCTV", description: "x", necessity: "x", approvedOn: "2026-12-01", reviewOn: "2027-12-01", newRiskFactors: ["profiling"] });
    await run("2027-01-10", send, "23:30");
    expect(outbox).toHaveLength(1);
    await run("2027-01-11", send, "00:30");
    expect(outbox).toHaveLength(2);
    expect(outbox[1].text).toContain("- Review the DPIA, as its activity has a new risk: CCTV\n");
  });

  it("keeps organisations apart", async () => {
    await addPolicy("Retention schedule", "2027-01-10");
    const other = await addOrg("Duka", { reminderEmail: "duka@example.test" });
    await db.insert(policies).values({ orgId: other, title: "Duka policy", kind: "data_protection", approvedOn: "2026-01-01", reviewOn: "2027-01-10" });
    await run("2027-01-10");
    expect(outbox.map((m) => m.to[0]).sort()).toEqual(["duka@example.test", "office@sunrise.test"]);
    expect(outbox.find((m) => m.to[0] === "office@sunrise.test")!.text).not.toContain("Duka");
  });

  it("waits for a lapsed organisation to pay, and skips a deleted one", async () => {
    await addPolicy("Retention schedule", "2027-01-10");
    await db.update(organizations).set({ trialEndsAt: at("2027-01-01") });
    await run("2027-01-10");
    expect(outbox).toEqual([]);
    expect(await log()).toEqual([]);
    await db.update(organizations).set({ paidUntil: at("2027-03-01"), deletedAt: at("2027-01-10") });
    await run("2027-01-11");
    expect(outbox).toEqual([]);
    await db.update(organizations).set({ deletedAt: null });
    await run("2027-01-12");
    expect(outbox).toHaveLength(1);
  });

  it("claims nothing when there's nobody to tell", async () => {
    await addPolicy("Retention schedule", "2027-01-10");
    await db.update(organizations).set({ reminderEmail: null });
    await run("2027-01-10");
    expect(await log()).toEqual([]);
    const [u] = await db.insert(users).values({ email: "owner@sunrise.test", name: "Owner", passwordHash: "x", emailVerifiedAt: new Date() }).returning();
    await db.insert(memberships).values({ orgId, userId: u.id, role: "owner" });
    expect((await run("2027-01-10")).sent[0].to).toEqual(["owner@sunrise.test"]);
  });

  it("retries after a failed send", async () => {
    await addPolicy("Retention schedule", "2027-01-10");
    const r = await run("2027-01-10", async () => { throw new Error("SMTP down"); });
    expect(r).toMatchObject({ sent: [], failed: [{ orgId, error: "SMTP down" }] });
    expect(await log()).toEqual([]);
    expect((await run("2027-01-10", send, "10:00")).sent).toHaveLength(1);
  });

  it("sends once when two runs overlap", async () => {
    await addPolicy("Retention schedule", "2027-01-10");
    await Promise.all([run("2027-01-10"), run("2027-01-10")]);
    expect(outbox).toHaveLength(1);
  });

  it("leaves a claim another run holds, then takes it over once it's abandoned", async () => {
    const itemId = await addPolicy("Retention schedule", "2027-01-10");
    await db.insert(reviewReminderLog).values({ orgId, itemId, cause: "2027-01-10", recipients: [], claimedAt: at("2027-01-10", "09:00") });
    await run("2027-01-10", send, "09:20");
    expect(outbox).toEqual([]);
    await run("2027-01-10", send, "10:00");
    expect(outbox).toHaveLength(1);
    expect(await log()).toMatchObject([{ recipients: ["office@sunrise.test"], sentAt: at("2027-01-10", "10:00") }]);
  });

  it("drops a review recorded while the run was sending to someone else", async () => {
    await addPolicy("Retention schedule", "2027-01-10");
    const other = await addOrg("Duka");
    await db.insert(policies).values({ orgId: other, title: "Duka policy", kind: "data_protection", approvedOn: "2026-01-01", reviewOn: "2027-01-10" });
    const r = await run("2027-01-10", async (m) => {
      await send(m);
      await db.update(policies).set({ reviewOn: "2028-01-10" });
    });
    expect(r).toMatchObject({ checked: 2, failed: [] });
    expect(outbox).toHaveLength(1);
  });

  it("doesn't send a claimed review that was recorded just before the email went", async () => {
    await addPolicy("Retention schedule", "2027-01-10");
    const racing = afterClaim(async () => {
      expect(await log()).toHaveLength(1);
      await db.update(policies).set({ reviewOn: "2028-01-10" });
    });
    const r = await runReviewReminders(racing, send, { now: at("2027-01-10") });
    expect(r).toMatchObject({ checked: 1, sent: [], failed: [] });
    expect(outbox).toEqual([]);
    expect(await log()).toEqual([]);
  });

  it("marks sent only the reviews the email named", async () => {
    const done = await addPolicy("Retention schedule", "2027-01-10");
    const left = await addPolicy("Breach plan", "2027-01-10");
    const racing = afterClaim(() => db.update(policies).set({ reviewOn: "2028-01-10" }).where(eq(policies.id, done)));
    const r = await runReviewReminders(racing, send, { now: at("2027-01-10") });
    expect(r.sent).toMatchObject([{ items: 1 }]);
    expect(outbox[0].text).not.toContain("Retention schedule");
    expect(await log()).toMatchObject([{ itemId: left, sentAt: at("2027-01-10") }]);
  });

  it("leaves a review that came due after the claim for the next email", async () => {
    await addPolicy("Retention schedule", "2027-01-10");
    const racing = afterClaim(() => addPolicy("Breach plan", "2027-01-10"));
    await runReviewReminders(racing, send, { now: at("2027-01-10") });
    expect(outbox[0].text).not.toMatch(/Breach plan|Still waiting/);
    await run("2027-01-11");
    expect(outbox[1].text.split("Still waiting")[0]).toContain("Breach plan");
  });

  it("doesn't start a second email while one begun before midnight is still going", async () => {
    await addPolicy("Retention schedule", "2027-01-10");
    await run("2027-01-10", async (m) => {
      await send(m);
      await addPolicy("Breach plan", "2027-01-11");
      expect(await run("2027-01-11", send, "00:05")).toMatchObject({ sent: [], failed: [] });
    }, "23:50");
    expect(outbox).toHaveLength(1);
    await run("2027-01-11", send, "01:00");
    expect(outbox).toHaveLength(2);
  });

  it("announces a DPIA's new risk even after its review date was, and each time one is gained", async () => {
    const id = await addDpia({ reviewOn: "2027-01-10" });
    const gain = (day: string) => db.update(dpias).set({ newRiskFactors: ["cctv"], newRisksAt: at(day) }).where(eq(dpias.id, id));
    await run("2027-01-10");
    await gain("2027-01-11");
    await run("2027-01-11");
    await run("2027-01-12");
    expect(outbox).toHaveLength(2);
    const [now, waiting] = outbox[1].text.split("Still waiting from earlier emails:");
    expect(now).toContain("has a new risk: CCTV");
    expect(waiting).toContain("- Review the DPIA: CCTV (due 10 Jan 2027)");
    // Removed from the activity, then added again.
    await db.update(dpias).set({ newRiskFactors: [] }).where(eq(dpias.id, id));
    await run("2027-01-13");
    expect(outbox).toHaveLength(2);
    await gain("2027-01-14");
    await run("2027-01-14");
    expect(outbox).toHaveLength(3);
  });
});
