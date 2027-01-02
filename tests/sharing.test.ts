import { describe, expect, it } from "vitest";
import { agreedLate, daysToSharingReview, sharingGaps, sharingStatus, sharingTransferGap, shownSharingStatus, type SharingGapInput } from "@/lib/sharing";
import { parseSharingForm } from "@/lib/sharing-form";

const today = "2026-10-10";
const activity = { id: "a1", name: "Student records", crossBorder: false };
const sharing = (over: Partial<SharingGapInput> = {}): SharingGapInput => ({
  recipient: "County office",
  direction: "give",
  frequency: "routine",
  outsideKenya: false,
  dataShared: "Results",
  purpose: "Ranking",
  retention: "1 year",
  safeguards: "Encrypted",
  legalDuty: "",
  requestedOn: null,
  requestRef: "",
  agreementSignedOn: "2026-01-05",
  agreementRef: "Contracts folder",
  reviewOn: "2026-10-11",
  ...over,
});
const oneOff = (over: Partial<SharingGapInput> = {}) =>
  sharing({ frequency: "one_off", agreementSignedOn: null, agreementRef: "", requestedOn: "2026-05-01", requestRef: "Letters file", ...over });

describe("sharing status", () => {
  it("puts a missing agreement for routine sharing first", () => {
    expect(sharingStatus(sharing({ agreementSignedOn: null, purpose: "" }), today)).toBe("no_agreement");
  });

  it("isn't finished without what reg. 21(6) names", () => {
    for (const missing of ["dataShared", "purpose", "retention", "safeguards"] as const) {
      expect(sharingStatus(sharing({ [missing]: "" }), today)).toBe("incomplete");
    }
  });

  it("needs a written request, not an agreement, for a one-off", () => {
    expect(sharingStatus(oneOff(), today)).toBe("complete");
    expect(sharingStatus(oneOff({ requestedOn: null }), today)).toBe("incomplete");
  });

  it("asks for neither when a law requires the sharing, but still for what is shared and why", () => {
    const duty = { legalDuty: "Income Tax Act", agreementSignedOn: null, requestedOn: null, retention: "", safeguards: "" };
    expect(sharingStatus(sharing(duty), today)).toBe("complete");
    expect(sharingStatus(oneOff(duty), today)).toBe("complete");
    expect(sharingGaps(sharing(duty), activity, [])).toEqual([]);
    expect(sharingStatus(sharing({ ...duty, purpose: "" }), today)).toBe("incomplete");
  });

  it("is due for review from the review date", () => {
    expect(sharingStatus(sharing(), today)).toBe("complete");
    expect(sharingStatus(sharing(), "2026-10-11")).toBe("review_due");
    expect(daysToSharingReview(sharing(), today)).toBe(1);
  });

  it("notices sharing that began before its agreement", () => {
    expect(agreedLate({ ...sharing(), startedOn: "2026-01-04" })).toBe(true);
    expect(agreedLate({ ...sharing(), startedOn: "2026-01-05" })).toBe(false);
    expect(agreedLate({ ...sharing({ legalDuty: "An Act" }), startedOn: "2025-01-01" })).toBe(false);
  });
});

describe("sharing gaps", () => {
  it("keeps a record from reading as complete", () => {
    expect(shownSharingStatus(sharing(), activity, [], today)).toBe("complete");
    expect(shownSharingStatus(sharing({ agreementRef: "" }), activity, [], today)).toBe("incomplete");
    expect(shownSharingStatus(sharing({ outsideKenya: true }), activity, [], today)).toBe("incomplete");
    expect(shownSharingStatus(sharing({ agreementRef: "", reviewOn: today }), activity, [], today)).toBe("incomplete");
    expect(shownSharingStatus(sharing({ reviewOn: today }), activity, [], today)).toBe("review_due");
    expect(shownSharingStatus(sharing({ agreementSignedOn: null }), null, [], today)).toBe("no_agreement");
  });

  it("has none when the record is complete", () => {
    expect(sharingGaps(sharing(), activity, [])).toEqual([]);
    expect(sharingGaps(oneOff(), activity, [])).toEqual([]);
  });

  it("is never empty for a record that isn't finished", () => {
    const records = [sharing({ agreementSignedOn: null }), oneOff({ requestedOn: null }), ...(["dataShared", "purpose", "retention", "safeguards"] as const).map((k) => sharing({ [k]: "" }))];
    for (const r of records) expect(sharingGaps(r, activity, [])).toHaveLength(1);
  });

  it("asks where the paper is kept and for an activity", () => {
    expect(sharingGaps(sharing({ agreementRef: "" }), null, [])).toEqual(["Say where the signed agreement is kept.", "Link the processing activity this data belongs to."]);
    expect(sharingGaps(oneOff({ requestRef: "" }), activity, [])).toEqual(["Say where the written request is kept."]);
  });

  it("wants a transfer record naming an organisation abroad that is given data", () => {
    const abroad = sharing({ outsideKenya: true });
    const sending = { ...activity, crossBorder: true };
    expect(sharingTransferGap(abroad, activity, [])).toMatch(/your RoPA doesn't say Student records sends data abroad/);
    expect(sharingTransferGap(abroad, sending, [{ activityId: "a1", recipient: "Someone else" }])).toMatch(/no transfer record for Student records names County office/);
    expect(sharingTransferGap(abroad, sending, [{ activityId: "a1", recipient: "County Office Ltd" }])).toBeNull();
    expect(sharingTransferGap({ ...abroad, direction: "receive" }, activity, [])).toBeNull();
    expect(sharingTransferGap({ ...abroad, direction: "both" }, activity, [])).not.toBeNull();
  });
});

describe("parseSharingForm", () => {
  const form = (over: Record<string, string> = {}) => {
    const f = new FormData();
    const fields = { activityId: "3f0c8a52-6c1e-4d7b-9a55-0e6a4d1f2b3c", recipient: " County office ", direction: "give", frequency: "routine", ...over };
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    return f;
  };
  const errorKeys = (f: FormData) => (parseSharingForm(f, today).error?.issues ?? []).map((i) => i.path[0]).sort();

  it("accepts a bare record, with dates empty", () => {
    expect(parseSharingForm(form(), today).data).toMatchObject({ recipient: "County office", outsideKenya: false, legalDuty: "", agreementSignedOn: null, reviewOn: null });
    expect(parseSharingForm(form({ outsideKenya: "on" }), today).data).toMatchObject({ outsideKenya: true });
  });

  it("needs an organisation, an activity, and a direction and frequency it knows", () => {
    expect(errorKeys(form({ recipient: " ", activityId: "x", direction: "up", frequency: "" }))).toEqual(["activityId", "direction", "frequency", "recipient"]);
  });

  it("lets sharing be planned, but not signed or requested, in the future", () => {
    expect(errorKeys(form({ startedOn: "2027-01-01" }))).toEqual([]);
    expect(errorKeys(form({ agreementSignedOn: "2026-10-11", requestedOn: "2026-10-11" }))).toEqual(["agreementSignedOn", "requestedOn"]);
    expect(errorKeys(form({ agreementSignedOn: "2026-10-01", reviewOn: "2026-09-30" }))).toEqual(["reviewOn"]);
  });

  it("won't review the sharing before it started", () => {
    expect(errorKeys(form({ startedOn: "2026-06-01", reviewOn: "2026-05-31" }))).toEqual(["reviewOn"]);
    expect(errorKeys(form({ startedOn: "2026-06-01", reviewOn: "2026-06-01" }))).toEqual([]);
  });
});
