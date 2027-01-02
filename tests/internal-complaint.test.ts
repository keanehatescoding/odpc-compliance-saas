import { describe, expect, it } from "vitest";
import { ALSO_LOG, daysWaited, internalComplaintGaps, internalComplaintName, internalComplaintStatus, type InternalComplaintLike } from "@/lib/internal-complaint";
import { parseInternalComplaintForm } from "@/lib/internal-complaint-form";

const today = "2026-10-10";
const complaint = (over: Partial<InternalComplaintLike> = {}): InternalComplaintLike => ({
  receivedOn: "2026-10-01",
  replyBy: null,
  repliedOn: null,
  handledBy: "The DPO",
  onBehalf: false,
  authorityProof: "",
  actionTaken: "",
  toldOfOdpc: false,
  ...over,
});
const replied = (over: Partial<InternalComplaintLike> = {}) => complaint({ repliedOn: "2026-10-04", actionTaken: "Took it down", toldOfOdpc: true, ...over });

describe("internalComplaintStatus", () => {
  it("is overdue only after the organisation's own date, and never once replied", () => {
    expect(internalComplaintStatus(complaint(), today)).toBe("open");
    expect(internalComplaintStatus(complaint({ replyBy: today }), today)).toBe("open");
    expect(internalComplaintStatus(complaint({ replyBy: "2026-10-09" }), today)).toBe("overdue");
    expect(internalComplaintStatus(replied({ replyBy: "2026-10-02" }), today)).toBe("replied");
  });

  it("counts the wait up to the reply", () => {
    expect(daysWaited(complaint(), today)).toBe(9);
    expect(daysWaited(replied(), today)).toBe(3);
  });
});

describe("internalComplaintGaps", () => {
  it("asks for the outcome only once there is a reply", () => {
    expect(internalComplaintGaps(complaint())).toEqual([]);
    expect(internalComplaintGaps(complaint({ handledBy: "" }))).toEqual(["Say who is dealing with it."]);
    expect(internalComplaintGaps(replied())).toEqual([]);
    expect(internalComplaintGaps(replied({ actionTaken: "", toldOfOdpc: false, handledBy: "" }))).toHaveLength(3);
    expect(internalComplaintGaps(replied({ handledBy: "" }))).toEqual(["Say who dealt with it."]);
  });

  it("asks how someone complaining for another person was checked, before and after the reply", () => {
    for (const c of [complaint, replied]) {
      expect(internalComplaintGaps(c({ onBehalf: true }))[0]).toContain("how you checked they may act");
      expect(internalComplaintGaps(c({ onBehalf: true, authorityProof: "Signed letter" }))).toEqual([]);
    }
  });
});

it("points a leak to the breach log, and a request to the request log", () => {
  expect(ALSO_LOG.disclosure?.href).toBe("/breaches/new");
  expect(ALSO_LOG.accuracy?.href).toBe("/requests/new");
  expect(ALSO_LOG.other).toBeUndefined();
});

it("names a complaint by its date alone", () => {
  expect(internalComplaintName(complaint())).toBe("the complaint made to you on 1 Oct 2026");
});

describe("parseInternalComplaintForm", () => {
  const form = (over: Record<string, string> = {}) => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ receivedOn: "2026-10-01", kind: "disclosure", summary: "List on the board", ...over })) f.set(k, v);
    return parseInternalComplaintForm(f, today);
  };
  const wrong = (over: Record<string, string>) => {
    const r = form(over);
    return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
  };

  it("needs only the date, the type and what happened", () => {
    const r = form();
    expect(r.success && r.data).toMatchObject({ activityId: null, replyBy: null, repliedOn: null, onBehalf: false, toldOfOdpc: false, complainant: "" });
    const empty = parseInternalComplaintForm(new FormData(), today);
    expect(empty.success ? [] : empty.error.issues.map((i) => i.path[0]).sort()).toEqual(["kind", "receivedOn", "summary"]);
  });

  it("keeps proof of authority only for someone acting for another person", () => {
    const own = form({ authorityProof: "Letter" });
    expect(own.success && own.data.authorityProof).toBe("");
    const other = form({ authorityProof: "Letter", onBehalf: "on" });
    expect(other.success && other.data).toMatchObject({ onBehalf: true, authorityProof: "Letter" });
  });

  it("refuses dates that can't be right", () => {
    expect(wrong({ receivedOn: "2026-10-11" })).toEqual(["receivedOn"]);
    expect(wrong({ replyBy: "2026-09-30" })).toEqual(["replyBy"]);
    expect(wrong({ repliedOn: "2026-10-11" })).toEqual(["repliedOn"]);
    expect(wrong({ repliedOn: "2026-09-30" })).toEqual(["repliedOn"]);
    expect(wrong({ kind: "made-up", activityId: "nonsense" }).sort()).toEqual(["activityId", "kind"]);
  });
});
