import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import {
  appealBy,
  awaitsResponse,
  complaintStatus,
  daysToAct,
  defaultDueOn,
  dueComplaintAlert,
  dueOnAfterEdit,
  respondedLate,
  type ComplaintLike,
} from "@/lib/complaint";
import { runComplaintAlerts } from "@/lib/complaint-alerts";
import { parseComplaintForm } from "@/lib/complaint-form";
import type { EmailMessage } from "@/lib/email";
import { openTestDb } from "./helpers/db";

const complaint = (over: Partial<ComplaintLike> = {}): ComplaintLike => ({
  kind: "complaint",
  receivedOn: "2026-10-01",
  dueOn: "2026-10-22",
  respondedOn: null,
  closedOn: null,
  ...over,
});

describe("deadlines", () => {
  it("gives a complaint 21 days and leaves the rest to the notice", () => {
    expect(defaultDueOn("complaint", "2026-10-01")).toBe("2026-10-22");
    expect(defaultDueOn("enforcement_notice", "2026-10-01")).toBeNull();
    expect(defaultDueOn("penalty_notice", "2026-10-01")).toBeNull();
    expect(defaultDueOn("information", "2026-10-01")).toBeNull();
  });

  it("is open, then due soon, then overdue", () => {
    const c = complaint();
    expect(complaintStatus(c, "2026-10-16")).toBe("open");
    expect(complaintStatus(c, "2026-10-17")).toBe("due_soon");
    expect(complaintStatus(c, "2026-10-22")).toBe("due_soon");
    expect(complaintStatus(c, "2026-10-23")).toBe("overdue");
    expect(daysToAct(c, "2026-10-23")).toBe(-1);
  });

  it("waits on the ODPC once responded, and flags a late response", () => {
    const onTime = complaint({ respondedOn: "2026-10-22" });
    const late = complaint({ respondedOn: "2026-10-23" });
    expect(complaintStatus(onTime, "2026-12-01")).toBe("responded");
    expect(awaitsResponse(complaintStatus(onTime, "2026-12-01"))).toBe(false);
    expect(respondedLate(onTime)).toBe(false);
    expect(respondedLate(late)).toBe(true);
  });

  it("is closed once the ODPC has decided, responded to or not", () => {
    expect(complaintStatus(complaint({ respondedOn: "2026-10-10", closedOn: "2026-11-20" }), "2026-12-01")).toBe("closed");
    expect(complaintStatus(complaint({ closedOn: "2026-10-05" }), "2026-12-01")).toBe("closed");
  });
});

describe("appealBy", () => {
  it("counts from the day an enforcement notice arrived, closed or not", () => {
    const notice = { kind: "enforcement_notice", receivedOn: "2026-10-01" };
    expect(appealBy({ ...notice, closedOn: null })).toBe("2026-10-31");
    expect(appealBy({ ...notice, closedOn: "2026-12-01" })).toBe("2026-10-31");
  });

  it("counts from the decision otherwise, and never for a request for information", () => {
    expect(appealBy(complaint())).toBeNull();
    expect(appealBy(complaint({ closedOn: "2026-11-01" }))).toBe("2026-12-01");
    expect(appealBy(complaint({ kind: "information", closedOn: "2026-11-01" }))).toBeNull();
  });
});

describe("dueOnAfterEdit", () => {
  const before = { kind: "complaint", receivedOn: "2026-10-01", dueOn: "2026-10-22" };

  it("moves a default deadline with a corrected received date", () => {
    expect(dueOnAfterEdit(before, { ...before, receivedOn: "2026-09-28" })).toBe("2026-10-19");
    expect(dueOnAfterEdit(before, before)).toBe("2026-10-22");
  });

  it("keeps a date changed in the same edit, or one taken from the letter", () => {
    expect(dueOnAfterEdit(before, { ...before, receivedOn: "2026-09-28", dueOn: "2026-10-15" })).toBe("2026-10-15");
    const fromLetter = { ...before, dueOn: "2026-10-15" };
    expect(dueOnAfterEdit(fromLetter, { ...fromLetter, receivedOn: "2026-09-28" })).toBe("2026-10-15");
  });

  it("keeps a manual date when the kind has no legal default", () => {
    const notice = { kind: "information", receivedOn: "2026-10-01", dueOn: "2026-10-22" };
    expect(dueOnAfterEdit(notice, { ...notice, receivedOn: "2026-09-28" })).toBe("2026-10-22");
  });

  it("clears an untouched default when the kind changes to one with no legal default", () => {
    expect(dueOnAfterEdit(before, { ...before, kind: "enforcement_notice" })).toBeNull();
    expect(dueOnAfterEdit(before, { ...before, kind: "penalty_notice" })).toBeNull();
  });

  it("keeps a default explicitly re-entered unchanged", () => {
    expect(dueOnAfterEdit(before, { ...before, receivedOn: "2026-09-28" }, true)).toBe("2026-10-22");
  });
});

describe("dueComplaintAlert", () => {
  it("sends due-soon then overdue, once each", () => {
    const c = complaint();
    expect(dueComplaintAlert(c, "2026-10-16", new Set())).toBeNull();
    expect(dueComplaintAlert(c, "2026-10-17", new Set())).toBe("due_soon");
    expect(dueComplaintAlert(c, "2026-10-18", new Set(["due_soon"]))).toBeNull();
    expect(dueComplaintAlert(c, "2026-10-23", new Set(["due_soon"]))).toBe("overdue");
    expect(dueComplaintAlert(c, "2026-10-24", new Set(["due_soon", "overdue"]))).toBeNull();
  });

  it("sends only the overdue email for one logged late", () => {
    expect(dueComplaintAlert(complaint(), "2026-10-30", new Set())).toBe("overdue");
  });

  it("stays quiet once responded or closed", () => {
    expect(dueComplaintAlert(complaint({ respondedOn: "2026-10-03" }), "2026-10-23", new Set())).toBeNull();
    expect(dueComplaintAlert(complaint({ closedOn: "2026-10-03" }), "2026-10-23", new Set())).toBeNull();
  });
});

describe("parseComplaintForm", () => {
  const today = "2026-10-05";
  const form = (fields: Record<string, string>) => {
    const fd = new FormData();
    const base = { kind: "complaint", receivedOn: "2026-10-01", summary: "A parent says we shared her number with a tutor." };
    for (const [k, v] of Object.entries({ ...base, ...fields })) fd.set(k, v);
    return parseComplaintForm(fd, today);
  };
  const formAt = (on: string, fields: Record<string, string>, before?: ComplaintLike) => {
    const fd = new FormData();
    const base = { kind: "complaint", receivedOn: "2026-10-01", summary: "A parent says we shared her number with a tutor." };
    for (const [k, v] of Object.entries({ ...base, ...fields })) fd.set(k, v);
    return parseComplaintForm(fd, on, before);
  };
  const errors = (r: ReturnType<typeof form>) =>
    Object.fromEntries((r.error?.issues ?? []).map((i) => [String(i.path[0]), i.message]));

  it("accepts the minimum, and counts 21 days for a complaint", () => {
    const r = form({});
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ dueOn: "2026-10-22", respondedOn: null, closedOn: null, reference: "" });
  });

  it("keeps the date the letter gives", () => {
    expect(form({ dueOn: "2026-10-15" }).data?.dueOn).toBe("2026-10-15");
    expect(errors(form({ dueOn: "2026-09-30" }))).toHaveProperty("dueOn");
  });

  it("moves an unchanged default deadline before checking it against a corrected received date", () => {
    const before = complaint();
    const r = formAt(
      "2026-11-05",
      { receivedOn: "2026-10-25", dueOn: before.dueOn },
      before,
    );
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ receivedOn: "2026-10-25", dueOn: "2026-11-15" });
  });

  it("still checks a deadline the user entered", () => {
    const before = complaint();
    const r = formAt("2026-11-05", { receivedOn: "2026-10-25", dueOn: "2026-10-24" }, before);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => String(i.path[0]))).toContain("dueOn");
  });

  it("keeps a default explicitly re-entered unchanged on an edit", () => {
    const before = complaint();
    const r = formAt(
      "2026-10-05",
      { receivedOn: "2026-09-25", dueOn: before.dueOn, dueOnEdited: "1" },
      before,
    );
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ receivedOn: "2026-09-25", dueOn: "2026-10-22" });
  });

  it("rejects an explicit deadline left behind by a corrected received date", () => {
    const before = complaint();
    const r = formAt(
      "2026-11-05",
      { receivedOn: "2026-10-25", dueOn: before.dueOn, dueOnEdited: "1" },
      before,
    );
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => String(i.path[0]))).toContain("dueOn");
  });

  it("needs the notice's own date for anything but a complaint", () => {
    expect(errors(form({ kind: "enforcement_notice" }))).toHaveProperty("dueOn");
    expect(form({ kind: "enforcement_notice", dueOn: "2026-10-30" }).success).toBe(true);
  });

  it("asks for the notice's date when an edit changes a complaint to a kind with no legal default", () => {
    const before = complaint();
    const r = formAt("2026-10-05", { kind: "enforcement_notice", receivedOn: before.receivedOn, dueOn: before.dueOn }, before);
    expect(r.success).toBe(false);
    if (!r.success) expect(errors(r)).toHaveProperty("dueOn");
  });

  it("requires the received date and rejects future dates", () => {
    expect(errors(form({ receivedOn: "" }))).toHaveProperty("receivedOn");
    expect(errors(form({ receivedOn: "2026-10-06" }))).toHaveProperty("receivedOn");
    expect(errors(form({ receivedOn: "2026-02-30" }))).toHaveProperty("receivedOn");
  });

  it("rejects a response before receipt, in the future, or without a date", () => {
    expect(errors(form({ respondedOn: "2026-09-30" }))).toHaveProperty("respondedOn");
    expect(errors(form({ respondedOn: "2026-10-06" }))).toHaveProperty("respondedOn");
    expect(errors(form({ response: "Sent our account by email." }))).toHaveProperty("respondedOn");
    expect(form({ respondedOn: "2026-10-03" }).success).toBe(true);
  });

  it("needs the closing date and the outcome together", () => {
    expect(errors(form({ closedOn: "2026-10-04" }))).toHaveProperty("outcome");
    expect(errors(form({ outcome: "Withdrawn by the complainant." }))).toHaveProperty("closedOn");
    expect(errors(form({ respondedOn: "2026-10-04", closedOn: "2026-10-03", outcome: "Dismissed." }))).toHaveProperty("closedOn");
    expect(form({ respondedOn: "2026-10-03", closedOn: "2026-10-04", outcome: "Dismissed." }).success).toBe(true);
  });

  it("keeps a review of an enforcement notice, and of nothing else", () => {
    const fd = (over: Record<string, string>) => {
      const f = new FormData();
      const fields = { kind: "enforcement_notice", receivedOn: "2026-10-01", dueOn: "2026-10-30", summary: "Stop filming", ...over };
      for (const [k, v] of Object.entries(fields)) f.set(k, v);
      return f;
    };
    const review = { reviewAppliedOn: "2026-10-05", reviewOutcome: "Changed" };
    const ok = parseComplaintForm(fd(review), "2026-10-10");
    expect(ok.success && ok.data).toMatchObject(review);
    const other = parseComplaintForm(fd({ ...review, kind: "penalty_notice" }), "2026-10-10");
    expect(other.success && other.data).toMatchObject({ reviewAppliedOn: null, reviewOutcome: "" });
    const refused: Record<string, string>[] = [{ reviewAppliedOn: "2026-09-30" }, { reviewAppliedOn: "2026-10-11" }, { reviewOutcome: "Changed" }];
    for (const bad of refused) {
      const parsed = parseComplaintForm(fd(bad), "2026-10-10");
      expect(parsed.success ? [] : parsed.error.issues.map((i) => i.path.join("."))).toEqual(["reviewAppliedOn"]);
    }
  });

  it("follows a new deadline after a review, keeping what was sent before", () => {
    const fd = (over: Record<string, string>) => {
      const f = new FormData();
      const fields = { kind: "enforcement_notice", receivedOn: "2026-10-01", dueOn: "2026-11-15", summary: "Stop filming", response: "Moved the cameras on 3 October", ...over };
      for (const [k, v] of Object.entries(fields)) f.set(k, v);
      return parseComplaintForm(f, "2026-10-10");
    };
    const review = { reviewAppliedOn: "2026-10-05", reviewOutcome: "More to do by 15 November" };
    const again = fd(review);
    expect(again.success && again.data).toMatchObject({ respondedOn: null, closedOn: null, dueOn: "2026-11-15", response: "Moved the cameras on 3 October" });
    expect(again.success && complaintStatus(again.data, "2026-10-10")).toBe("open");
    // Without a review, or for anything else, a response still needs its date.
    expect(fd({}).success).toBe(false);
    expect(fd({ ...review, kind: "penalty_notice" }).success).toBe(false);
  });

  it("rejects an unknown kind and an empty summary", () => {
    expect(errors(form({ kind: "summons" }))).toHaveProperty("kind");
    expect(errors(form({ summary: " " }))).toHaveProperty("summary");
  });
});

describe("runComplaintAlerts", () => {
  let db: Db;
  let outbox: EmailMessage[];
  const send = async (m: EmailMessage) => void outbox.push(m);
  // Noon in Nairobi on the given day.
  const on = (date: string) => new Date(`${date}T12:00:00+03:00`);

  beforeEach(async () => {
    db = await openTestDb();
    outbox = [];
  });

  async function setup(over: Partial<typeof schema.complaints.$inferInsert> = {}) {
    const [o] = await db
      .insert(schema.organizations)
      .values({ name: "Sunrise Academy", sector: "education", size: "micro_small" })
      .returning();
    const [u] = await db
      .insert(schema.users)
      .values({ email: `owner-${o.id}@example.co.ke`, name: "Owner", passwordHash: "x", emailVerifiedAt: new Date() })
      .returning();
    await db.insert(schema.memberships).values({ userId: u.id, orgId: o.id, role: "owner" });
    const [c] = await db
      .insert(schema.complaints)
      .values({
        orgId: o.id,
        kind: "complaint",
        reference: "ODPC/CONF/1/5 (77)",
        receivedOn: "2026-10-01",
        dueOn: "2026-10-22",
        complainant: "Achieng Otieno",
        summary: "Shared a phone number.",
        ...over,
      })
      .returning();
    return { user: u, complaint: c };
  }

  it("warns owners as the deadline nears and again once it passes", async () => {
    const { user, complaint } = await setup();
    await runComplaintAlerts(db, send, { now: on("2026-10-16") });
    const r = await runComplaintAlerts(db, send, { now: on("2026-10-17"), appUrl: "https://app.test" });
    await runComplaintAlerts(db, send, { now: on("2026-10-18") });
    await runComplaintAlerts(db, send, { now: on("2026-10-23") });

    expect(r.sent).toEqual([{ complaintId: complaint.id, kind: "due_soon", to: [user.email] }]);
    expect(outbox.map((m) => m.subject)).toEqual([
      "Sunrise Academy: respond to the ODPC complaint (5 days left)",
      "Sunrise Academy: the ODPC complaint is overdue",
    ]);
    expect(outbox[0].text).toContain("https://app.test/complaints/" + complaint.id);
    expect(outbox[0].text).toContain("22 Oct 2026");
    expect(outbox[0].text).toContain("reference ODPC/CONF/1/5 (77)");
    expect(outbox[1].text).toContain("has passed");
  });

  it("never names the complainant", async () => {
    await setup();
    await runComplaintAlerts(db, send, { now: on("2026-10-17") });
    await runComplaintAlerts(db, send, { now: on("2026-10-23") });
    expect(outbox).toHaveLength(2);
    for (const m of outbox) expect(m.subject + m.text).not.toContain("Achieng");
  });

  it("words the email for the kind of notice", async () => {
    await setup({ kind: "enforcement_notice", dueOn: "2026-10-30" });
    await runComplaintAlerts(db, send, { now: on("2026-10-28") });
    expect(outbox[0].subject).toBe("Sunrise Academy: comply with the ODPC enforcement notice (2 days left)");
    expect(outbox[0].text).toContain("received an enforcement notice");
    expect(outbox[0].text).toContain("s.58");
  });

  it("uses Nairobi's date, not the server's", async () => {
    await setup();
    // 22:30 UTC on 16 Oct is already 17 Oct in Nairobi.
    await runComplaintAlerts(db, send, { now: new Date("2026-10-16T22:30:00Z") });
    expect(outbox).toHaveLength(1);
  });

  it("stops once it has been responded to or closed", async () => {
    const { complaint } = await setup();
    await setup({ closedOn: "2026-10-04", outcome: "Withdrawn." });
    await db.update(schema.complaints).set({ respondedOn: "2026-10-04" }).where(eq(schema.complaints.id, complaint.id));
    const r = await runComplaintAlerts(db, send, { now: on("2026-10-23") });
    expect(r.checked).toBe(0);
    expect(outbox).toHaveLength(0);
  });

  it("checks only the one asked for", async () => {
    const { complaint } = await setup();
    await setup();
    const r = await runComplaintAlerts(db, send, { now: on("2026-10-17"), complaintId: complaint.id });
    expect(r.checked).toBe(1);
    expect(outbox).toHaveLength(1);
  });

  it("decides on the current deadline when an edit lands mid-run", async () => {
    const { complaint } = await setup();
    // Move the deadline after the run has listed the complaint but before it claims an alert.
    const racing = new Proxy(db, {
      get(target, prop, receiver) {
        if (prop !== "transaction") return Reflect.get(target, prop, receiver);
        return async (...args: Parameters<Db["transaction"]>) => {
          await target.update(schema.complaints).set({ dueOn: "2026-10-30" }).where(eq(schema.complaints.id, complaint.id));
          return target.transaction(...args);
        };
      },
    });
    const r = await runComplaintAlerts(racing, send, { now: on("2026-10-17") });
    expect(r.sent).toHaveLength(0);

    // The due-soon alert for the new deadline still goes out.
    await runComplaintAlerts(db, send, { now: on("2026-10-28") });
    expect(outbox.map((m) => m.subject)).toEqual(["Sunrise Academy: respond to the ODPC complaint (2 days left)"]);
  });

  // A db whose first transaction (the alert claim) is followed, once committed, by an edit.
  function editedAfterClaim(edit: () => Promise<unknown>): Db {
    let claimed = false;
    return new Proxy(db, {
      get(target, prop, receiver) {
        if (prop !== "transaction") return Reflect.get(target, prop, receiver);
        return async (...args: Parameters<Db["transaction"]>) => {
          const result = await target.transaction(...args);
          if (!claimed) {
            claimed = true;
            await edit();
          }
          return result;
        };
      },
    });
  }

  it("doesn't send an alert claimed before an edit corrected the deadline", async () => {
    const { complaint } = await setup();
    // An edit commits after the worker claims the overdue alert but before it sends.
    const racing = editedAfterClaim(async () => {
      await db
        .update(schema.complaints)
        .set({ receivedOn: "2026-10-25", dueOn: "2026-11-15" })
        .where(eq(schema.complaints.id, complaint.id));
      await db.delete(schema.complaintAlertLog).where(eq(schema.complaintAlertLog.complaintId, complaint.id));
    });

    const r = await runComplaintAlerts(racing, send, { now: on("2026-10-23") });
    expect(r.sent).toEqual([]);
    expect(outbox).toHaveLength(0);
    expect(await db.select().from(schema.complaintAlertLog)).toEqual([]);
  });

  it("still sends an alert claimed before an edit that left the deadline alone", async () => {
    const { user, complaint } = await setup();
    const racing = editedAfterClaim(() =>
      db
        .update(schema.complaints)
        .set({ summary: "Shared a phone number and an address.", updatedAt: new Date() })
        .where(eq(schema.complaints.id, complaint.id)),
    );

    const r = await runComplaintAlerts(racing, send, { now: on("2026-10-17") });
    expect(r.sent).toEqual([{ complaintId: complaint.id, kind: "due_soon", to: [user.email] }]);
    expect(outbox).toHaveLength(1);
    const [log] = await db.select().from(schema.complaintAlertLog);
    expect(log.sentAt).not.toBeNull();
  });

  it("sends a claimed alert as the complaint reads after an edit", async () => {
    const { complaint } = await setup();
    const racing = editedAfterClaim(() =>
      db
        .update(schema.complaints)
        .set({ reference: "ODPC/CONF/1/5 (78)", updatedAt: new Date() })
        .where(eq(schema.complaints.id, complaint.id)),
    );

    await runComplaintAlerts(racing, send, { now: on("2026-10-17") });
    expect(outbox).toHaveLength(1);
    expect(outbox[0].text).toContain("(reference ODPC/CONF/1/5 (78))");
  });

  it("sends a claimed alert to the reminder address set after the claim", async () => {
    const { complaint } = await setup();
    const racing = editedAfterClaim(() =>
      db
        .update(schema.organizations)
        .set({ reminderEmail: "compliance@sunrise.ke" })
        .where(eq(schema.organizations.id, complaint.orgId)),
    );

    const r = await runComplaintAlerts(racing, send, { now: on("2026-10-17") });
    expect(r.sent).toEqual([{ complaintId: complaint.id, kind: "due_soon", to: ["compliance@sunrise.ke"] }]);
    expect(outbox.map((m) => m.to)).toEqual([["compliance@sunrise.ke"]]);
    const [log] = await db.select().from(schema.complaintAlertLog);
    expect(log.recipients).toEqual(["compliance@sunrise.ke"]);
  });

  it("doesn't send an alert claimed before the response was recorded", async () => {
    const { complaint } = await setup();
    const racing = editedAfterClaim(() =>
      db
        .update(schema.complaints)
        .set({ respondedOn: "2026-10-17", updatedAt: new Date() })
        .where(eq(schema.complaints.id, complaint.id)),
    );

    const r = await runComplaintAlerts(racing, send, { now: on("2026-10-17") });
    expect(r.sent).toEqual([]);
    expect(outbox).toHaveLength(0);
    expect(await db.select().from(schema.complaintAlertLog)).toEqual([]);
  });

  it("reports a complaint whose lock wait times out and carries on with the rest", async () => {
    const { complaint: a } = await setup();
    const { complaint: b } = await setup();
    // The first claim transaction fails as Postgres does when lock_timeout runs
    // out behind an edit left open.
    let calls = 0;
    const timingOut = new Proxy(db, {
      get(target, prop, receiver) {
        if (prop !== "transaction") return Reflect.get(target, prop, receiver);
        return (...args: Parameters<Db["transaction"]>) =>
          calls++ === 0 ? Promise.reject(new Error("canceling statement due to lock timeout")) : target.transaction(...args);
      },
    });

    const r = await runComplaintAlerts(timingOut, send, { now: on("2026-10-17") });

    expect(r.checked).toBe(2);
    expect(r.failed).toEqual([{ complaintId: expect.any(String), error: "canceling statement due to lock timeout" }]);
    expect(r.sent).toHaveLength(1);
    const failedId = r.failed[0].complaintId;
    expect([a.id, b.id]).toContain(failedId);
    expect(r.sent[0].complaintId).not.toBe(failedId);
    expect(outbox).toHaveLength(1);
    // Nothing was claimed for the one that timed out, so the next run sends it.
    expect((await db.select().from(schema.complaintAlertLog)).map((l) => l.complaintId)).toEqual([r.sent[0].complaintId]);
    const next = await runComplaintAlerts(db, send, { now: on("2026-10-17") });
    expect(next.sent.map((s) => s.complaintId)).toEqual([failedId]);
  });

  it("limits every lock wait to 5 seconds", async () => {
    await setup();
    // The in-memory database has one connection, so nothing can really contend
    // for a lock. Read the limit in force in each transaction instead.
    const limits: unknown[] = [];
    const recording = new Proxy(db, {
      get(target, prop, receiver) {
        if (prop !== "transaction") return Reflect.get(target, prop, receiver);
        return ((fn, config) =>
          target.transaction(async (tx) => {
            const value = await fn(tx);
            const [row] = await tx
              .select({ limit: sql`current_setting('lock_timeout')` })
              .from(sql`(select 1) as one`);
            limits.push(row.limit);
            return value;
          }, config)) as Db["transaction"];
      },
    });
    const failing = async () => {
      throw new Error("smtp down");
    };

    // Claim, recheck, release.
    expect((await runComplaintAlerts(recording, failing, { now: on("2026-10-17") })).failed).toHaveLength(1);
    expect(limits).toEqual(["5s", "5s", "5s"]);

    // Claim, recheck, mark sent.
    limits.length = 0;
    expect((await runComplaintAlerts(recording, send, { now: on("2026-10-17") })).sent).toHaveLength(1);
    expect(limits).toEqual(["5s", "5s", "5s"]);
  });

  it("releases the claim when sending fails, so the next run retries", async () => {
    await setup();
    const failing = async () => {
      throw new Error("SMTP down");
    };
    const r = await runComplaintAlerts(db, failing, { now: on("2026-10-17") });
    expect(r.failed).toHaveLength(1);
    await runComplaintAlerts(db, send, { now: on("2026-10-17") });
    expect(outbox).toHaveLength(1);
  });
});
