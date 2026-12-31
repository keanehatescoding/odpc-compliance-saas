import { describe, expect, it } from "vitest";
import {
  breachStatus,
  dueBreachAlert,
  hoursLeft,
  LISTED_DATA_KEYS,
  listedDataUnchecked,
  notificationDeadline,
  notificationSections,
  outstandingTasks,
  subjectNoticeRequired,
  type NoticeBreach,
} from "@/lib/breach";
import { parseBreachForm } from "@/lib/breach-form";
import { formatDateTime, parseKenyaDateTime, toKenyaDateTimeLocal } from "@/lib/dates";

// 27 Sep 2026, 09:00 in Nairobi.
const discoveredAt = new Date("2026-09-27T06:00:00Z");
const at = (hoursAfter: number) => new Date(discoveredAt.getTime() + hoursAfter * 3_600_000);

function breach(over: Partial<NoticeBreach> = {}): NoticeBreach {
  return {
    role: "controller",
    discoveredAt,
    risk: "unassessed",
    dataUnintelligible: false,
    listedData: [],
    listedDataNone: false,
    noSubjectNoticeGround: null,
    notifiedAt: null,
    subjectsNotifiedAt: null,
    closedAt: null,
    kind: "misdirected",
    description: "Fee list sent to the alumni WhatsApp group.",
    discoveryNotes: "",
    occurredAt: null,
    dataSubjects: "Parents",
    approxSubjects: 142,
    dataCategories: "Names, phone numbers",
    sensitiveCategories: [],
    riskNotes: "",
    measures: "",
    subjectAdvice: "",
    unauthorisedParty: "",
    contactPerson: "",
    delayReason: "",
    noSubjectNoticeReason: "",
    ...over,
  };
}

describe("Kenya date-times", () => {
  it("round-trips datetime-local values as Nairobi time", () => {
    expect(parseKenyaDateTime("2026-09-27T09:00")).toEqual(discoveredAt);
    expect(toKenyaDateTimeLocal(discoveredAt)).toBe("2026-09-27T09:00");
    expect(formatDateTime(discoveredAt)).toMatch(/27 Sept?\.? 2026.*09:00/);
  });

  it("rejects malformed values", () => {
    for (const v of ["", "2026-09-27", "2026-02-30T10:00", "2026-09-27T24:00", "2026-09-27T09:60", "junk"]) {
      expect(parseKenyaDateTime(v), v).toBeNull();
    }
  });
});

describe("deadlines and status", () => {
  it("gives controllers 72 hours and processors 48", () => {
    expect(notificationDeadline(breach())).toEqual(at(72));
    expect(notificationDeadline(breach({ role: "processor" }))).toEqual(at(48));
  });

  it("runs the clock until the risk is assessed as unlikely", () => {
    expect(breachStatus(breach(), at(10))).toBe("open");
    expect(breachStatus(breach(), at(73))).toBe("overdue");
    expect(breachStatus(breach({ risk: "real_risk" }), at(73))).toBe("overdue");
    expect(breachStatus(breach({ risk: "unlikely" }), at(73))).toBe("not_required");
  });

  it("always requires processors to notify the controller", () => {
    expect(breachStatus(breach({ role: "processor", risk: "unlikely" }), at(10))).toBe("open");
  });

  it("stops once notified or closed", () => {
    expect(breachStatus(breach({ notifiedAt: at(80) }), at(90))).toBe("notified");
    expect(breachStatus(breach({ notifiedAt: at(5), closedAt: at(20) }), at(90))).toBe("closed");
  });

  it("counts whole hours towards the deadline", () => {
    expect(hoursLeft(breach(), at(30.5))).toBe(41);
    expect(hoursLeft(breach(), at(72.2))).toBe(-1);
  });

  it("only asks controllers to tell affected people when harm is likely and the data was readable", () => {
    expect(subjectNoticeRequired(breach({ risk: "real_risk" }))).toBe(true);
    expect(subjectNoticeRequired(breach({ risk: "real_risk", dataUnintelligible: true }))).toBe(false);
    expect(subjectNoticeRequired(breach({ risk: "unassessed" }))).toBe(false);
    expect(subjectNoticeRequired(breach({ role: "processor", risk: "real_risk" }))).toBe(false);
  });

  it("drops telling people only when who they are can't be established", () => {
    expect(subjectNoticeRequired(breach({ risk: "real_risk", noSubjectNoticeGround: "identity_unknown" }))).toBe(false);
    // An investigation delays it, so the task stays.
    const delayed = breach({ risk: "real_risk", notifiedAt: at(20), noSubjectNoticeGround: "investigation" });
    expect(outstandingTasks(delayed)).toEqual(["Tell the people affected"]);
  });

  it("flags an open breach ruled out before anyone checked the listed data", () => {
    const old = breach({ risk: "unlikely" });
    expect(listedDataUnchecked(old)).toBe(true);
    expect(breachStatus(old, at(80))).toBe("not_required");
    expect(listedDataUnchecked({ ...old, listedDataNone: true })).toBe(false);
    expect(listedDataUnchecked({ ...old, listedData: ["login"] })).toBe(false);
    expect(listedDataUnchecked({ ...old, closedAt: at(20) })).toBe(false);
    expect(listedDataUnchecked({ ...old, notifiedAt: at(20) })).toBe(false);
    expect(listedDataUnchecked({ ...old, role: "processor" })).toBe(false);
    expect(listedDataUnchecked(breach({ risk: "real_risk" }))).toBe(false);
  });

  it("lists outstanding tasks", () => {
    expect(outstandingTasks(breach())).toEqual(["Assess the risk of harm to the people affected", "Notify the ODPC"]);
    expect(outstandingTasks(breach({ risk: "real_risk", notifiedAt: at(20) }))).toEqual(["Tell the people affected"]);
    expect(outstandingTasks(breach({ closedAt: at(20) }))).toEqual([]);
  });
});

describe("dueBreachAlert", () => {
  const none = new Set<string>();

  it("sends only the most urgent stage", () => {
    expect(dueBreachAlert(breach(), at(1), none)).toBe("logged");
    expect(dueBreachAlert(breach(), at(50), none)).toBe("deadline_24h");
    expect(dueBreachAlert(breach(), at(73), none)).toBe("overdue");
  });

  it("skips stages already sent", () => {
    expect(dueBreachAlert(breach(), at(10), new Set(["logged"]))).toBeNull();
    expect(dueBreachAlert(breach(), at(50), new Set(["logged"]))).toBe("deadline_24h");
  });

  it("is silent once no notification is pending", () => {
    expect(dueBreachAlert(breach({ risk: "unlikely" }), at(50), none)).toBeNull();
    expect(dueBreachAlert(breach({ notifiedAt: at(40) }), at(50), none)).toBeNull();
  });
});

describe("parseBreachForm", () => {
  const now = at(30);
  const form = (fields: Record<string, string | string[]>) => {
    const fd = new FormData();
    const base = {
      title: "Fee list leak",
      kind: "misdirected",
      role: "controller",
      description: "Sent to the wrong WhatsApp group.",
      discoveredAt: "2026-09-27T09:00",
      risk: "unassessed",
    };
    for (const [k, v] of Object.entries({ ...base, ...fields })) {
      for (const x of [v].flat()) fd.append(k, x);
    }
    return parseBreachForm(fd, now);
  };
  const errors = (r: ReturnType<typeof form>) =>
    Object.fromEntries((r.error?.issues ?? []).map((i) => [String(i.path[0]), i.message]));

  it("accepts the minimum needed to log a breach", () => {
    const r = form({});
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ discoveredAt, occurredAt: null, approxSubjects: null, sensitiveCategories: [] });
  });

  it("requires a discovery time that isn't in the future", () => {
    expect(errors(form({ discoveredAt: "" }))).toHaveProperty("discoveredAt");
    expect(errors(form({ discoveredAt: "2026-09-29T09:00" })).discoveredAt).toMatch(/future/);
  });

  it("checks the order of events", () => {
    const e = errors(form({ occurredAt: "2026-09-27T10:00", notifiedAt: "2026-09-27T08:00" }));
    expect(e.occurredAt).toMatch(/after you found out/);
    expect(e.notifiedAt).toMatch(/before you became aware/);
  });

  it("requires reasons for a late notification", () => {
    expect(form({ risk: "real_risk", notifiedAt: "2026-09-27T12:00" }).success).toBe(true);
    const late = { role: "processor", discoveredAt: "2026-09-25T09:00", notifiedAt: "2026-09-27T10:00" };
    expect(errors(form(late)).delayReason).toMatch(/48-hour/);
    expect(form({ ...late, delayReason: "Controller's contact was unreachable." }).success).toBe(true);
  });

  it("requires reasoning when a controller rules out harm", () => {
    expect(errors(form({ risk: "unlikely" })).riskNotes).toMatch(/why/);
    expect(
      form({ risk: "unlikely", riskNotes: "Encrypted laptop, key not compromised.", listedDataNone: "on" }).success,
    ).toBe(true);
  });

  it("makes a controller check the listed data before ruling out harm", () => {
    const unlikely = { risk: "unlikely", riskNotes: "The recipient deleted it unread." };
    expect(errors(form(unlikely)).listedData).toMatch(/Check this list/);
    expect(form({ ...unlikely, role: "processor" }).success).toBe(true);
    expect(form({ risk: "real_risk" }).success).toBe(true);

    for (const key of LISTED_DATA_KEYS) {
      expect(errors(form({ ...unlikely, listedData: key })).risk, key).toMatch(/reg\. 37/);
    }
    const confirmed = form({ ...unlikely, listedData: ["login", "debts_credit"], unlikelyConfirmed: "debts_credit,login" });
    expect(confirmed.data).toMatchObject({ listedData: ["login", "debts_credit"], unlikelyConfirmed: true });
    // A confirmation covers only the data it was given for.
    expect(errors(form({ ...unlikely, listedData: ["debts_credit", "login"], unlikelyConfirmed: "debts_credit" })).risk).toMatch(/reg\. 37/);
    expect(errors(form({ ...unlikely, listedData: "login", unlikelyConfirmed: "login", riskNotes: "" })).riskNotes).toMatch(/why/);
  });

  it("refuses contradictory or unknown listed data", () => {
    expect(errors(form({ listedData: "login", listedDataNone: "on" })).listedData).toMatch(/Untick/);
    expect(errors(form({ listedData: "favourite_colour" }))).toHaveProperty("listedData");
  });

  it("keeps the confirmation only while it overrides something", () => {
    for (const over of [{ role: "controller", risk: "real_risk" }, { role: "processor", risk: "unlikely" }]) {
      expect(form({ ...over, listedData: "login", unlikelyConfirmed: "login" }).data?.unlikelyConfirmed).toBe(false);
    }
  });

  it("requires an explanation for not telling the people affected", () => {
    const r = form({ risk: "real_risk", noSubjectNoticeGround: "investigation" });
    expect(errors(r).noSubjectNoticeReason).toMatch(/reg\. 38\(2\)/);
    expect(form({ noSubjectNoticeGround: "" }).data?.noSubjectNoticeGround).toBeNull();
    expect(errors(form({ noSubjectNoticeGround: "embarrassing" }))).toHaveProperty("noSubjectNoticeGround");
    const closing = { risk: "real_risk", notifiedAt: "2026-09-27T20:00", closedAt: "2026-09-28T09:00", noSubjectNoticeReason: "No names in the file." };
    expect(form({ ...closing, noSubjectNoticeGround: "identity_unknown" }).success).toBe(true);
    expect(errors(form({ ...closing, noSubjectNoticeGround: "investigation" })).closedAt).toMatch(/told the people affected/);
  });

  it("won't close a breach with a notification outstanding", () => {
    const closing = { risk: "real_risk", closedAt: "2026-09-28T09:00" };
    const closeErrors = (r: ReturnType<typeof form>) =>
      (r.error?.issues ?? []).filter((i) => i.path[0] === "closedAt").map((i) => i.message);
    expect(closeErrors(form(closing))).toEqual([
      expect.stringMatching(/notified the ODPC/),
      expect.stringMatching(/told the people affected/),
    ]);
    expect(errors(form({ closedAt: "2026-09-28T09:00" })).closedAt).toBeDefined();
    const notified = { ...closing, notifiedAt: "2026-09-27T20:00" };
    expect(closeErrors(form(notified))).toEqual([expect.stringMatching(/told the people affected/)]);
    expect(form({ ...notified, subjectsNotifiedAt: "2026-09-27T21:00" }).success).toBe(true);
  });

  it("validates the head count and sensitive categories", () => {
    expect(errors(form({ approxSubjects: "about 100" }))).toHaveProperty("approxSubjects");
    expect(form({ approxSubjects: "142", sensitiveCategories: ["Health status"] }).data).toMatchObject({
      approxSubjects: 142,
      sensitiveCategories: ["Health status"],
    });
    expect(errors(form({ sensitiveCategories: ["Favourite colour"] }))).toHaveProperty("sensitiveCategories");
  });
});

describe("notificationSections", () => {
  const ctx = { orgName: "Sunrise Academy", certificateNumber: "ODPC/DC/1", activities: ["School fees"], log: [], now: at(30) };

  it("marks the gaps still to fill", () => {
    const s = notificationSections(breach(), ctx);
    expect(s[0].body).toBe("Sunrise Academy\nODPC registration certificate ODPC/DC/1");
    expect(s.find((x) => x.heading === "Data and people affected")?.body).toContain("Processing activities affected: School fees");
    expect(s.filter((x) => x.missing).map((x) => x.heading)).toEqual([
      "How we became aware",
      "Likely consequences",
      "Steps taken since we became aware",
      "Measures taken or proposed",
      "Recommended steps for affected people",
      "Contact person",
    ]);
    expect(s.find((x) => x.heading === "Identity of the unauthorised party")?.body).toBe("Not known");
  });

  it("gives the particulars of reg. 38", () => {
    const b = breach({ discoveryNotes: "A parent phoned the bursar.", listedData: ["login", "debts_credit"] });
    // The incident log comes newest first.
    const log = [
      { createdAt: at(3), note: "Asked members to delete it.", inNotice: true, role: "controller" },
      { createdAt: at(2), note: "Private: speak to the bursar about discipline.", inNotice: false, role: "controller" },
      { createdAt: at(1), note: "Removed the message.", inNotice: true, role: "controller" },
    ];
    const s = notificationSections(b, { ...ctx, log });
    const body = (heading: string) => s.find((x) => x.heading === heading)?.body;
    expect(body("How we became aware")).toBe(`Became aware: ${formatDateTime(discoveredAt)}\n\nA parent phoned the bursar.`);
    expect(body("Steps taken since we became aware")).toBe(
      `${formatDateTime(at(1))}: Removed the message.\n${formatDateTime(at(3))}: Asked members to delete it.`,
    );
    // Entries that weren't chosen, or were chosen for another recipient while the page loaded, stay out.
    for (const change of [{ inNotice: false }, { role: "processor" }]) {
      const none = notificationSections(b, { ...ctx, log: log.map((u) => ({ ...u, ...change })) });
      expect(none.find((x) => x.heading === "Steps taken since we became aware")?.missing).toBe(true);
    }
    expect(body("Data and people affected")).toMatch(/real risk of harm \(reg\. 37 and Second Schedule\): Debts and balances.*; An account name/);
  });

  it("gives the grounds for not telling people, until they are told", () => {
    const grounds = (over: Partial<NoticeBreach>) =>
      notificationSections(breach({ risk: "real_risk", ...over }), ctx).find((x) => x.heading === "Why affected people are not being told")?.body;
    const unknown = { noSubjectNoticeGround: "identity_unknown", noSubjectNoticeReason: "The file had no names." };
    expect(grounds({})).toBeUndefined();
    expect(grounds(unknown)).toBe("We can't establish who the affected people are (s.43(1)(b)).\nThe file had no names.");
    expect(grounds({ dataUnintelligible: true })).toMatch(/s\.43\(6\)/);
    expect(grounds({ ...unknown, subjectsNotifiedAt: at(5) })).toBeUndefined();
    expect(grounds({ ...unknown, role: "processor" })).toBeUndefined();
  });

  it("adds reasons for delay only when late", () => {
    const has = (b: NoticeBreach, now: Date) =>
      notificationSections(b, { ...ctx, now }).some((x) => x.heading === "Reasons for the delay");
    expect(has(breach(), at(30))).toBe(false);
    expect(has(breach(), at(80))).toBe(true);
    expect(has(breach({ notifiedAt: at(70) }), at(80))).toBe(false);
    expect(has(breach({ notifiedAt: at(75) }), at(80))).toBe(true);
  });
});
