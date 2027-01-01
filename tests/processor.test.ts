import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { changedFields, describe as describeRecord, FIELD_LABELS, recordActivity, subjectLinks } from "@/lib/activity";
import { carriedOver, CONTRACT_TERMS, daysToReview, processorGaps, processorStatus, subProcessorGaps, type ProcessorGapInput } from "@/lib/processor";
import { parseProcessorForm, parseSubProcessorForm } from "@/lib/processor-form";
import { openTestDb } from "./helpers/db";

const { activityLog, organizations, processingActivities, processorActivities, processors, users } = schema;

const today = "2026-10-10";

describe("contract status", () => {
  it("has no contract until one is signed", () => {
    expect(processorStatus({ contractSignedOn: null, contractReviewOn: null }, today)).toBe("no_contract");
    expect(processorStatus({ contractSignedOn: "2026-01-15", contractReviewOn: null }, today)).toBe("in_place");
  });

  it("is due for review from the review date", () => {
    const p = { contractSignedOn: "2025-10-10", contractReviewOn: "2026-10-10" };
    expect(processorStatus(p, "2026-10-09")).toBe("in_place");
    expect(processorStatus(p, "2026-10-10")).toBe("review_due");
    expect(processorStatus(p, "2026-11-01")).toBe("review_due");
    expect(daysToReview(p, "2026-10-03")).toBe(7);
    expect(daysToReview(p, "2026-10-12")).toBe(-2);
  });

  it("counts no days to a review that isn't set", () => {
    expect(daysToReview({ contractSignedOn: "2026-01-15", contractReviewOn: null }, today)).toBeNull();
  });
});

describe("processorGaps", () => {
  const complete: ProcessorGapInput = {
    contractSignedOn: "2026-01-15",
    guarantees: "ODPC processor certificate seen",
    location: "Kenya",
    outsideKenya: false,
  };
  const fees = { name: "Fees", crossBorder: false };

  it("finds nothing missing from a complete record", () => {
    expect(processorGaps(complete, [fees])).toEqual([]);
  });

  it("asks for the contract, the security check and the activities", () => {
    const gaps = processorGaps({ ...complete, contractSignedOn: null, guarantees: "" }, []);
    expect(gaps).toHaveLength(3);
    expect(gaps[0]).toContain("written contract");
    expect(gaps[1]).toContain("secure");
    expect(gaps[2]).toContain("processing activities");
  });

  it("names linked activities that don't record the transfer outside Kenya", () => {
    const abroad = { ...complete, outsideKenya: true, location: "Ireland" };
    expect(processorGaps(abroad, [fees, { name: "Payroll", crossBorder: true }])).toEqual([
      "They hold data outside Kenya, but your RoPA doesn't record a transfer for: Fees.",
    ]);
    expect(processorGaps(abroad, [{ name: "Payroll", crossBorder: true }])).toEqual([]);
    expect(processorGaps({ ...abroad, location: "" }, [{ name: "Payroll", crossBorder: true }])).toEqual([
      "Say which country they hold the data in.",
    ]);
  });
});

describe("contract terms", () => {
  it("cover every particular regulation 24(2) lists, and regulation 25", () => {
    const bases = CONTRACT_TERMS.map((t) => t.basis).join("; ");
    for (const letter of ["a", "b", "c", "d", "e", "f"]) expect(bases).toContain(`reg. 24(2)(${letter})`);
    expect(bases).toContain("reg. 25");
    expect(bases).toContain("s.42(2)(b)");
  });
});

describe("subProcessorGaps", () => {
  const host = { name: "Cloud Host", location: "Nairobi", outsideKenya: false, authorisedOn: "2026-02-01", sameTerms: true };
  const fees = { id: "a1", name: "Fees", crossBorder: false };
  const payroll = { id: "a2", name: "Payroll", crossBorder: true };

  it("finds nothing missing once they're authorised on the same terms", () => {
    expect(subProcessorGaps(host, "Elimu", [fees], [])).toEqual([]);
  });

  it("asks for the authorisation and the terms", () => {
    const gaps = subProcessorGaps({ ...host, authorisedOn: null, sameTerms: false }, "Elimu", [], []);
    expect(gaps).toHaveLength(2);
    expect(gaps[0]).toContain("authorisation");
    expect(gaps[1]).toContain("contract with Cloud Host");
  });

  it("asks for the country and the transfer when they're abroad", () => {
    expect(subProcessorGaps({ ...host, outsideKenya: true, location: "" }, "Elimu", [fees, payroll], [])).toEqual([
      "Say which country they hold the data in.",
      "They hold data outside Kenya, but your RoPA doesn't record a transfer for: Fees.",
      "No transfer record names Cloud Host. Add one saying what sending the data to them relies on.",
    ]);
  });

  it("matches an accented name however it was typed", () => {
    const abroad = { ...host, name: "Caf\u00e9 Cloud", outsideKenya: true, location: "France" };
    expect(subProcessorGaps(abroad, "Elimu", [payroll], [{ activityId: "a2", recipient: "Cafe\u0301 Cloud" }])).toEqual([]);
  });

  it("wants a transfer record that names them, not just one for the activity", () => {
    const abroad = { ...host, outsideKenya: true, location: "Ireland" };
    const gaps = (recipient: string, activityId: string | null = "a2") => subProcessorGaps(abroad, "Elimu", [payroll], [{ activityId, recipient }]);
    expect(gaps("CLOUD-HOST Ltd.")).toEqual([]);
    expect(gaps("Cloud")).toEqual([]);
    for (const missing of [gaps("Someone Else"), gaps("Cloud Hosting"), gaps("--"), gaps("Cloud Host", "a9"), gaps("Cloud Host", null)]) {
      expect(missing).toEqual([expect.stringContaining("No transfer record names Cloud Host")]);
    }
  });
});

describe("carriedOver", () => {
  const before = { name: "Cloud Host", service: "Hosting", location: "Kenya", outsideKenya: false, authorisedOn: "2026-02-01", sameTerms: true };

  it("lists what would pass to different details", () => {
    for (const change of [{ name: "Other Host" }, { service: "Support" }, { location: "Ireland" }, { outsideKenya: true }]) {
      expect(carriedOver(before, { ...before, ...change })).toEqual(["authorisation", "contract terms"]);
    }
    expect(carriedOver(before, { ...before, name: "Other Host", authorisedOn: "2026-03-01" })).toEqual(["contract terms"]);
    expect(carriedOver(before, { ...before, name: "Other Host", sameTerms: false })).toEqual(["authorisation"]);
  });

  it("is empty when the details stay, or there was nothing to carry", () => {
    expect(carriedOver(before, { ...before, authorisedOn: null })).toEqual([]);
    const fresh = { ...before, authorisedOn: null, sameTerms: false };
    expect(carriedOver(fresh, { ...before, name: "Other Host" })).toEqual([]);
  });
});

describe("parseSubProcessorForm", () => {
  const parse = (over: Record<string, string> = {}) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries({ name: "Cloud Host", service: "Hosts it", ...over })) fd.set(k, v);
    return parseSubProcessorForm(fd, today);
  };
  const bad = (over: Record<string, string>) => parse(over).error?.issues.map((i) => i.path[0]);

  it("accepts one nobody has authorised yet", () => {
    expect(parse().data).toMatchObject({ authorisedOn: null, sameTerms: false, outsideKenya: false });
    expect(parse({ authorisedOn: today, sameTerms: "on" }).data).toMatchObject({ authorisedOn: today, sameTerms: true });
  });

  it("needs a name, a service and a date that makes sense", () => {
    expect(bad({ name: "", service: "" })).toEqual(["name", "service"]);
    expect(bad({ authorisedOn: "2026-10-11" })).toEqual(["authorisedOn"]);
    expect(bad({ authorisationRef: "Schedule 2" })).toEqual(["authorisedOn"]);
  });
});

describe("parseProcessorForm", () => {
  const form = (over: Record<string, string> = {}) => {
    const fd = new FormData();
    const fields = { name: "Elimu Systems", service: "Hosts the school system", ...over };
    for (const [k, v] of Object.entries(fields)) fd.set(k, v);
    return fd;
  };
  const errors = (fd: FormData) => {
    const r = parseProcessorForm(fd, today);
    return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]));
  };

  it("accepts a processor with nothing but a name and what it does", () => {
    const r = parseProcessorForm(form(), today);
    expect(r.success && r.data).toMatchObject({
      name: "Elimu Systems",
      outsideKenya: false,
      contractSignedOn: null,
      contractReviewOn: null,
      guarantees: "",
    });
  });

  it("reads the contract dates and the outside-Kenya tick", () => {
    const r = parseProcessorForm(form({ outsideKenya: "on", contractSignedOn: "2026-01-15", contractReviewOn: "2027-01-15" }), today);
    expect(r.success && r.data).toMatchObject({ outsideKenya: true, contractSignedOn: "2026-01-15", contractReviewOn: "2027-01-15" });
  });

  it("needs a name and a service", () => {
    expect(Object.keys(errors(form({ name: "", service: "" }))).sort()).toEqual(["name", "service"]);
  });

  it("rejects a contract signed in the future, or reviewed before it was signed", () => {
    expect(errors(form({ contractSignedOn: "2026-10-11" }))).toHaveProperty("contractSignedOn");
    expect(errors(form({ contractSignedOn: "2026-01-15", contractReviewOn: "2026-01-14" }))).toHaveProperty("contractReviewOn");
    expect(errors(form({ contractSignedOn: "not a date" }))).toHaveProperty("contractSignedOn");
  });

  it("won't take a review date without a signed contract", () => {
    expect(errors(form({ contractReviewOn: "2027-01-15" }))).toEqual({ contractReviewOn: "Enter the date the contract was signed first." });
  });
});

describe("in the database", () => {
  let db: Db;
  let orgId: string;
  let activityId: string;
  let processorId: string;

  beforeEach(async () => {
    db = await openTestDb();

    const [org] = await db.insert(organizations).values({ name: "Sunrise Academy", sector: "education", size: "micro_small" }).returning();
    orgId = org.id;
    const [activity] = await db
      .insert(processingActivities)
      .values({ orgId, name: "Fees", purpose: "Collect fees", lawfulBasis: "contract", retentionPeriod: "7 years" })
      .returning();
    activityId = activity.id;
    const [processor] = await db.insert(processors).values({ orgId, name: "Elimu Systems", service: "Hosts the school system" }).returning();
    processorId = processor.id;
    await db.insert(processorActivities).values({ processorId, activityId });
  });

  it("drops the link, not the processor, when an activity is deleted", async () => {
    await db.delete(processingActivities).where(eq(processingActivities.id, activityId));
    expect(await db.select().from(processorActivities)).toEqual([]);
    expect(await db.select().from(processors)).toHaveLength(1);
  });

  it("drops the link, not the activity, when a processor is deleted", async () => {
    await db.delete(processors).where(eq(processors.id, processorId));
    expect(await db.select().from(processorActivities)).toEqual([]);
    expect(await db.select().from(processingActivities)).toHaveLength(1);
  });

  it("logs changes under their own area and links entries to the processor while it exists", async () => {
    const [user] = await db.insert(users).values({ email: "owner@sunrise.ke", name: "Wanjiku", passwordHash: "x" }).returning();
    const [before] = await db.select().from(processors).where(eq(processors.id, processorId));
    const fields = changedFields(
      { ...before, activityIds: [activityId] },
      { ...before, contractRef: "Signed DPA", activityIds: [] },
      FIELD_LABELS.processor,
    );
    expect(fields).toEqual(["processing activities", "contract reference"]);

    await recordActivity(db, { orgId, actorId: user.id, area: "processor", subjectId: processorId, summary: `added ${describeRecord.processor(before)}` });
    const rows = await db.select().from(activityLog);
    expect(rows[0]).toMatchObject({ area: "processor", summary: "added the processor “Elimu Systems”" });
    expect((await subjectLinks(db, orgId, rows)).get(rows[0].id)).toBe(`/processors/${processorId}`);

    await db.delete(processors).where(eq(processors.id, processorId));
    expect((await subjectLinks(db, orgId, rows)).size).toBe(0);
  });
});
