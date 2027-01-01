import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import type { EmailMessage } from "@/lib/email";
import {
  daysToRespond,
  dueRequestAlert,
  authorityUnrecorded,
  formatDaysLeft,
  liftedUntold,
  liftRecord,
  liftToldLate,
  requestStatus,
  respondedLate,
  restrictionInForce,
  responseDueOn,
  thirdPartiesOutstanding,
  thirdPartyRecord,
  type RequestLike,
} from "@/lib/subject-request";
import { runSubjectRequestAlerts } from "@/lib/subject-request-alerts";
import { parseSubjectRequestForm } from "@/lib/subject-request-form";
import { openTestDb } from "./helpers/db";

const request = (over: Partial<RequestLike> = {}): RequestLike => ({
  kind: "access",
  receivedOn: "2026-10-01",
  outcome: null,
  respondedOn: null,
  ...over,
});

describe("response deadlines", () => {
  it("counts calendar days from receipt, by kind", () => {
    expect(responseDueOn(request({ kind: "access" }))).toBe("2026-10-08");
    expect(responseDueOn(request({ kind: "erasure" }))).toBe("2026-10-15");
    expect(responseDueOn(request({ kind: "portability" }))).toBe("2026-10-31");
    expect(responseDueOn(request({ kind: "marketing" }))).toBe("2026-10-08");
  });

  it("is open, then due soon, then overdue", () => {
    const r = request();
    expect(requestStatus(r, "2026-10-05")).toBe("open");
    expect(requestStatus(r, "2026-10-06")).toBe("due_soon");
    expect(requestStatus(r, "2026-10-08")).toBe("due_soon");
    expect(requestStatus(r, "2026-10-09")).toBe("overdue");
    expect(daysToRespond(r, "2026-10-09")).toBe(-1);
  });

  it("stops the clock once responded, and flags a late response", () => {
    const onTime = request({ outcome: "completed", respondedOn: "2026-10-08" });
    const late = request({ outcome: "declined", respondedOn: "2026-10-09" });
    expect(requestStatus(onTime, "2026-12-01")).toBe("completed");
    expect(requestStatus(late, "2026-12-01")).toBe("declined");
    expect(respondedLate(onTime)).toBe(false);
    expect(respondedLate(late)).toBe(true);
  });

  it("formats days left", () => {
    expect(formatDaysLeft(3)).toBe("3 days left");
    expect(formatDaysLeft(1)).toBe("1 day left");
    expect(formatDaysLeft(0)).toBe("due today");
    expect(formatDaysLeft(-2)).toBe("2 days overdue");
  });
});

describe("telling third parties", () => {
  it("is outstanding once a correction, erasure or restriction is done and nothing is recorded", () => {
    const done = { ...request({ outcome: "completed", respondedOn: "2026-10-03" }), thirdParties: null };
    for (const kind of ["rectification", "erasure", "restriction"]) {
      expect(thirdPartiesOutstanding({ ...done, kind })).toBe(true);
      expect(thirdPartiesOutstanding({ ...done, kind, outcome: null })).toBe(false);
      expect(thirdPartiesOutstanding({ ...done, kind, outcome: "declined" })).toBe(false);
      for (const thirdParties of ["told", "not_told", "not_shared"]) expect(thirdPartiesOutstanding({ ...done, kind, thirdParties })).toBe(false);
    }
    for (const kind of ["access", "objection", "portability", "marketing"]) expect(thirdPartiesOutstanding({ ...done, kind })).toBe(false);
  });

  it("doesn't let an answer about one kind of request stand for another", () => {
    const told = { kind: "rectification", outcome: "completed", thirdParties: "told", thirdPartiesToldOn: "2026-10-03", thirdPartiesNotes: "SMS provider, by email." };
    const { kind: _k, outcome: _o, ...answer } = told;
    const cleared = { thirdParties: null, thirdPartiesToldOn: null, thirdPartiesNotes: answer.thirdPartiesNotes };
    expect(thirdPartyRecord(told, { kind: "rectification", outcome: "completed" }, answer)).toEqual(answer);
    expect(thirdPartyRecord(told, { kind: "erasure", outcome: "completed" }, answer)).toEqual(cleared);
    expect(thirdPartyRecord(told, { kind: "erasure", outcome: "completed" }, { ...answer, thirdPartiesToldOn: "2026-10-04" })).toMatchObject({ thirdParties: "told" });
    expect(thirdPartyRecord(told, { kind: "access", outcome: "completed" }, answer)).toEqual(cleared);
    // Never having shared it is as true of an erasure as of a correction.
    const notShared = { ...answer, thirdParties: "not_shared", thirdPartiesToldOn: null };
    expect(thirdPartyRecord({ ...told, ...notShared }, { kind: "erasure", outcome: "completed" }, notShared)).toEqual(notShared);
    // Nor for the data being restricted instead, unless they were told before there was an outcome.
    expect(thirdPartyRecord(told, { kind: "rectification", outcome: "restricted" }, answer)).toEqual(cleared);
    expect(thirdPartyRecord({ ...told, outcome: null }, { kind: "rectification", outcome: "restricted" }, answer)).toEqual(answer);
    // Taking the outcome away clears it too, so it can't come back for another one.
    expect(thirdPartyRecord(told, { kind: "rectification", outcome: null }, answer)).toEqual(cleared);
    // A form that didn't ask changes nothing.
    expect(thirdPartyRecord(told, { kind: "rectification", outcome: "completed" }, null)).toEqual(answer);
  });
});

describe("requests with no set time", () => {
  it.each(["automated", "anonymity"])("never fall due, run late or send an alert: %s", (kind) => {
    const r = request({ kind });
    expect(responseDueOn(r)).toBeNull();
    expect(daysToRespond(r, "2027-10-01")).toBeNull();
    expect(requestStatus(r, "2027-10-01")).toBe("open");
    expect(dueRequestAlert(r, "2027-10-01", new Set())).toBeNull();
    expect(respondedLate({ ...r, outcome: "completed", respondedOn: "2027-10-01" })).toBe(false);
  });
});

describe("authorityUnrecorded", () => {
  it("flags a representative with nothing to show they may act, unless the request was declined", () => {
    const r = { outcome: null, representative: "Advocate", representativeAuthority: "" };
    expect(authorityUnrecorded(r)).toBe(true);
    expect(authorityUnrecorded({ ...r, outcome: "completed" })).toBe(true);
    expect(authorityUnrecorded({ ...r, outcome: "declined" })).toBe(false);
    expect(authorityUnrecorded({ ...r, representativeAuthority: "Signed letter" })).toBe(false);
    expect(authorityUnrecorded({ ...r, representative: "" })).toBe(false);
  });
});

describe("restrictions", () => {
  const r = { ...request({ outcome: "completed", respondedOn: "2026-10-03" }), liftToldOn: null, liftedOn: null };

  it("are in force from a restriction, or from restricting instead, until lifted", () => {
    expect(restrictionInForce({ ...r, kind: "restriction" })).toBe(true);
    expect(restrictionInForce({ ...r, kind: "erasure", outcome: "restricted" })).toBe(true);
    expect(restrictionInForce({ ...r, kind: "restriction", liftedOn: "2026-10-20" })).toBe(false);
    for (const over of [{ kind: "restriction", outcome: null }, { kind: "restriction", outcome: "declined" }, { kind: "erasure" }]) {
      expect(restrictionInForce({ ...r, ...over })).toBe(false);
    }
  });

  it("are flagged when lifted without telling the person, or telling them too late", () => {
    const lifted = { ...r, kind: "restriction", liftedOn: "2026-10-20" };
    expect(liftedUntold(lifted)).toBe(true);
    expect(liftedUntold({ ...lifted, liftToldOn: "2026-10-20" })).toBe(false);
    expect(liftToldLate({ ...lifted, liftToldOn: "2026-10-20" })).toBe(false);
    expect(liftToldLate({ ...lifted, liftToldOn: "2026-10-21" })).toBe(true);
  });

  it("keep their dates only for the same restriction", () => {
    const dates = { liftToldOn: "2026-10-19", liftedOn: "2026-10-20", liftNotes: "By email." };
    const before = { kind: "restriction", ...dates };
    const now = { kind: "erasure", outcome: "restricted" };
    const cleared = { liftToldOn: null, liftedOn: null, liftNotes: "By email." };
    expect(liftRecord(before, { kind: "restriction", outcome: "completed" }, null)).toEqual(dates);
    expect(liftRecord(before, now, dates)).toEqual(cleared);
    expect(liftRecord(before, now, null)).toEqual(cleared);
    expect(liftRecord(before, now, { ...dates, liftedOn: "2026-10-21" })).toEqual({ ...dates, liftedOn: "2026-10-21" });
    expect(liftRecord(before, { kind: "restriction", outcome: "declined" }, dates)).toEqual(cleared);
  });

  it("count as answered", () => {
    expect(requestStatus({ ...r, kind: "erasure", outcome: "restricted" }, "2026-12-01")).toBe("restricted");
  });
});

describe("dueRequestAlert", () => {
  it("sends due-soon then overdue, once each", () => {
    const r = request();
    expect(dueRequestAlert(r, "2026-10-05", new Set())).toBeNull();
    expect(dueRequestAlert(r, "2026-10-06", new Set())).toBe("due_soon");
    expect(dueRequestAlert(r, "2026-10-07", new Set(["due_soon"]))).toBeNull();
    expect(dueRequestAlert(r, "2026-10-09", new Set(["due_soon"]))).toBe("overdue");
    expect(dueRequestAlert(r, "2026-10-10", new Set(["due_soon", "overdue"]))).toBeNull();
  });

  it("stays quiet once responded", () => {
    expect(dueRequestAlert(request({ outcome: "completed", respondedOn: "2026-10-03" }), "2026-10-09", new Set())).toBeNull();
  });
});

describe("parseSubjectRequestForm", () => {
  const today = "2026-10-05";
  const form = (fields: Record<string, string>) => {
    const fd = new FormData();
    const base = { kind: "access", receivedOn: "2026-10-01", requesterName: "Achieng Otieno", details: "Copy of my son's records." };
    for (const [k, v] of Object.entries({ ...base, ...fields })) fd.set(k, v);
    return parseSubjectRequestForm(fd, today);
  };
  const errors = (r: ReturnType<typeof form>) =>
    Object.fromEntries((r.error?.issues ?? []).map((i) => [String(i.path[0]), i.message]));

  it("accepts the minimum needed to log a request", () => {
    const r = form({});
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ outcome: null, respondedOn: null, representative: "" });
  });

  it("requires the received date and rejects future dates", () => {
    expect(errors(form({ receivedOn: "" }))).toHaveProperty("receivedOn");
    expect(errors(form({ receivedOn: "2026-10-06" }))).toHaveProperty("receivedOn");
    expect(errors(form({ receivedOn: "2026-02-30" }))).toHaveProperty("receivedOn");
  });

  it("needs the outcome and response date together", () => {
    expect(errors(form({ outcome: "completed" }))).toHaveProperty("respondedOn");
    expect(errors(form({ respondedOn: "2026-10-03" }))).toHaveProperty("outcome");
    expect(form({ outcome: "completed", respondedOn: "2026-10-03" }).success).toBe(true);
  });

  it("rejects a response before receipt or in the future", () => {
    expect(errors(form({ outcome: "completed", respondedOn: "2026-09-30" }))).toHaveProperty("respondedOn");
    expect(errors(form({ outcome: "completed", respondedOn: "2026-10-06" }))).toHaveProperty("respondedOn");
  });

  it("requires reasons for declining", () => {
    expect(errors(form({ outcome: "declined", respondedOn: "2026-10-03" }))).toHaveProperty("response");
    expect(form({ outcome: "declined", respondedOn: "2026-10-03", response: "Not someone whose data we hold." }).success).toBe(true);
  });

  it("needs the date and names once third parties are told, and a reason if some weren't", () => {
    const erasure = { kind: "erasure" };
    const told = { ...erasure, thirdParties: "told", thirdPartiesToldOn: "2026-10-03", thirdPartiesNotes: "SMS provider, by email." };
    expect(form(told).success).toBe(true);
    expect(errors(form({ ...told, thirdPartiesToldOn: "", thirdPartiesNotes: "" }))).toEqual({
      thirdPartiesToldOn: expect.any(String),
      thirdPartiesNotes: expect.any(String),
    });
    for (const thirdPartiesToldOn of ["2026-09-30", "2026-10-06"]) expect(errors(form({ ...told, thirdPartiesToldOn }))).toHaveProperty("thirdPartiesToldOn");
    expect(errors(form({ ...told, thirdParties: "" }))).toHaveProperty("thirdParties");
    expect(errors(form({ ...told, thirdParties: "not_shared" }))).toHaveProperty("thirdPartiesToldOn");
    expect(errors(form({ ...erasure, thirdParties: "not_told" }))).toHaveProperty("thirdPartiesNotes");
    expect(form({ ...erasure, thirdParties: "not_shared" }).success).toBe(true);
    // Listing who to tell before doing it is fine.
    expect(form({ ...erasure, thirdPartiesNotes: "SMS provider" }).success).toBe(true);
    expect(form({ ...told, kind: "access", thirdPartiesToldOn: "2026-09-30" }).success).toBe(true);
  });

  it("lets a correction or erasure be answered by restricting the data, with the reason", () => {
    const restricted = { kind: "erasure", outcome: "restricted", respondedOn: "2026-10-03", response: "Needed for the fees case." };
    expect(form(restricted).success).toBe(true);
    expect(form({ ...restricted, kind: "rectification" }).success).toBe(true);
    expect(errors(form({ ...restricted, response: "" }))).toHaveProperty("response");
    for (const kind of ["access", "restriction", "objection"]) expect(errors(form({ ...restricted, kind }))).toHaveProperty("outcome");
  });

  it("checks the dates a restriction was lifted", () => {
    const restriction = { kind: "restriction", outcome: "completed", respondedOn: "2026-10-03" };
    expect(form({ ...restriction, liftToldOn: "2026-10-04", liftedOn: "2026-10-05" }).success).toBe(true);
    // What happened can be recorded even when it was done in the wrong order.
    expect(form({ ...restriction, liftToldOn: "2026-10-05", liftedOn: "2026-10-04" }).success).toBe(true);
    for (const on of ["2026-09-30", "2026-10-06"]) {
      expect(Object.keys(errors(form({ ...restriction, liftToldOn: on, liftedOn: on })))).toEqual(["liftToldOn", "liftedOn"]);
    }
  });

  it("needs a person, what they considered and the outcome to close an automated decision", () => {
    const done = { kind: "automated", outcome: "completed", respondedOn: "2026-10-03" };
    expect(Object.keys(errors(form(done))).sort()).toEqual(["response", "reviewConsidered", "reviewedBy"]);
    expect(form({ ...done, reviewedBy: "Head of credit", reviewConsidered: "Payslips.", response: "Loan approved." }).success).toBe(true);
    expect(Object.keys(errors(form({ ...done, outcome: "declined" })))).toEqual(["response"]);
  });

  it("asks who is acting when only their authority is given", () => {
    expect(errors(form({ representativeAuthority: "Signed letter" }))).toHaveProperty("representative");
    expect(form({ representative: "Advocate", representativeAuthority: "Signed letter" }).success).toBe(true);
    expect(form({ representative: "Advocate" }).success).toBe(true);
  });

  it("rejects an unknown kind", () => {
    expect(errors(form({ kind: "delete_everything" }))).toHaveProperty("kind");
  });
});

describe("runSubjectRequestAlerts", () => {
  let db: Db;
  let outbox: EmailMessage[];
  const send = async (m: EmailMessage) => void outbox.push(m);
  // Noon in Nairobi on the given day.
  const on = (date: string) => new Date(`${date}T12:00:00+03:00`);

  beforeEach(async () => {
    db = await openTestDb();
    outbox = [];
  });

  async function setup(over: Partial<typeof schema.subjectRequests.$inferInsert> = {}) {
    const [o] = await db
      .insert(schema.organizations)
      .values({ name: "Sunrise Academy", sector: "education", size: "micro_small" })
      .returning();
    const [u] = await db
      .insert(schema.users)
      .values({ email: `owner-${o.id}@example.co.ke`, name: "Owner", passwordHash: "x", emailVerifiedAt: new Date() })
      .returning();
    await db.insert(schema.memberships).values({ userId: u.id, orgId: o.id, role: "owner" });
    const [r] = await db
      .insert(schema.subjectRequests)
      .values({ orgId: o.id, kind: "access", receivedOn: "2026-10-01", requesterName: "Achieng Otieno", details: "Records.", ...over })
      .returning();
    return { user: u, request: r };
  }

  it("warns owners as the deadline nears and again once it passes", async () => {
    const { user, request } = await setup();
    await runSubjectRequestAlerts(db, send, { now: on("2026-10-05") });
    const r = await runSubjectRequestAlerts(db, send, { now: on("2026-10-06"), appUrl: "https://app.test" });
    await runSubjectRequestAlerts(db, send, { now: on("2026-10-07") });
    await runSubjectRequestAlerts(db, send, { now: on("2026-10-09") });

    expect(r.sent).toEqual([{ requestId: request.id, kind: "due_soon", to: [user.email] }]);
    expect(outbox.map((m) => m.subject)).toEqual([
      "Sunrise Academy: respond to access request from Achieng Otieno (2 days left)",
      "Sunrise Academy: response to access request from Achieng Otieno is overdue",
    ]);
    expect(outbox[0].text).toContain("https://app.test/requests/" + request.id);
    expect(outbox[0].text).toContain("by 8 Oct 2026");
  });

  it("mentions third parties when they have to be told, until that's recorded", async () => {
    const { request } = await setup({ kind: "erasure" });
    await runSubjectRequestAlerts(db, send, { now: on("2026-10-14") });
    await db.update(schema.subjectRequests).set({ thirdParties: "not_shared" }).where(eq(schema.subjectRequests.id, request.id));
    await runSubjectRequestAlerts(db, send, { now: on("2026-10-16") });
    expect(outbox.map((m) => m.text.includes("tell them about the erasure too"))).toEqual([true, false]);
  });

  it("uses Nairobi's date, not the server's", async () => {
    await setup();
    // 22:30 UTC on 5 Oct is already 6 Oct in Nairobi.
    await runSubjectRequestAlerts(db, send, { now: new Date("2026-10-05T22:30:00Z") });
    expect(outbox).toHaveLength(1);
  });

  it("stops once the request has been answered", async () => {
    const { request } = await setup();
    await db
      .update(schema.subjectRequests)
      .set({ outcome: "completed", respondedOn: "2026-10-04" })
      .where(eq(schema.subjectRequests.id, request.id));
    const r = await runSubjectRequestAlerts(db, send, { now: on("2026-10-09") });
    expect(r.checked).toBe(0);
    expect(outbox).toHaveLength(0);
  });

  it("decides on the current deadline when an edit lands mid-run", async () => {
    const { request } = await setup();
    // Move the deadline after the run has listed the request but before it claims an alert.
    const racing = new Proxy(db, {
      get(target, prop, receiver) {
        if (prop !== "transaction") return Reflect.get(target, prop, receiver);
        return async (...args: Parameters<Db["transaction"]>) => {
          await target
            .update(schema.subjectRequests)
            .set({ receivedOn: "2026-10-05" })
            .where(eq(schema.subjectRequests.id, request.id));
          return target.transaction(...args);
        };
      },
    });
    const r = await runSubjectRequestAlerts(racing, send, { now: on("2026-10-06") });
    expect(r.sent).toHaveLength(0);

    // The due-soon alert for the new deadline still goes out.
    await runSubjectRequestAlerts(db, send, { now: on("2026-10-10") });
    expect(outbox.map((m) => m.subject)).toEqual([
      "Sunrise Academy: respond to access request from Achieng Otieno (2 days left)",
    ]);
  });

  it("releases the claim when sending fails, so the next run retries", async () => {
    await setup();
    const failing = async () => {
      throw new Error("SMTP down");
    };
    const r = await runSubjectRequestAlerts(db, failing, { now: on("2026-10-06") });
    expect(r.failed).toHaveLength(1);
    await runSubjectRequestAlerts(db, send, { now: on("2026-10-06") });
    expect(outbox).toHaveLength(1);
  });
});
