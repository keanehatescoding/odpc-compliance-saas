import { describe, expect, it } from "vitest";
import { SECTOR_KEYS } from "@/lib/dpa";
import {
  approvalBlockers,
  consultationRequired,
  odpcReview,
  odpcReviewSummary,
  DPIA_TEMPLATES,
  dpiaStatus,
  dpiaTemplatesForSector,
  draftDpia,
  pendingRiskFactors,
  getDpiaTemplate,
  highestLevel,
  reviewOnAfterEdit,
  RISK_FIELDS,
  riskErrorKey,
  riskLevel,
  type RiskInput,
} from "@/lib/dpia";
import { parseDpiaForm } from "@/lib/dpia-form";
import { ACTIVITY_TEMPLATES, type ActivityInput } from "@/lib/ropa";

const mitigated: RiskInput = {
  description: "Staff snoop on records",
  likelihood: "probable",
  severity: "severe",
  mitigation: "Audit trail reviewed monthly",
  residualLikelihood: "remote",
  residualSeverity: "significant",
};

function form(entries: Record<string, string | string[]>, risks: Partial<RiskInput>[] = []) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) for (const x of [v].flat()) fd.append(k, x);
  for (const r of risks) {
    const row = { ...mitigated, ...r };
    for (const [k, name] of Object.entries(RISK_FIELDS)) fd.append(name, row[k as keyof RiskInput]);
  }
  return fd;
}

const approvable = {
  title: "Patient records",
  description: "EMR for all patients",
  necessity: "Needed for care",
  approvedBy: "Dr Achieng, Medical Director",
};

describe("risk scoring", () => {
  it("multiplies likelihood by severity on a 3×3 grid", () => {
    expect(riskLevel("remote", "minimal")).toBe("low");
    expect(riskLevel("remote", "significant")).toBe("low");
    expect(riskLevel("possible", "significant")).toBe("medium");
    expect(riskLevel("remote", "severe")).toBe("medium");
    expect(riskLevel("possible", "severe")).toBe("high");
    expect(riskLevel("probable", "severe")).toBe("high");
  });

  it("summarises by the highest level", () => {
    expect(highestLevel([])).toBeNull();
    expect(highestLevel(["low", "high", "medium"])).toBe("high");
    expect(highestLevel(["low", "medium"])).toBe("medium");
  });

  it("requires ODPC consultation only when high risk remains after mitigation", () => {
    expect(consultationRequired([mitigated])).toBe(false);
    expect(consultationRequired([{ ...mitigated, residualLikelihood: "possible", residualSeverity: "severe" }])).toBe(true);
  });
});

describe("dpiaStatus", () => {
  it("is a draft until approved, then due for review on the review date", () => {
    expect(dpiaStatus({ approvedOn: null, reviewOn: null, newRiskFactors: [] }, "2026-10-03")).toBe("draft");
    expect(dpiaStatus({ approvedOn: "2026-01-10", reviewOn: "2027-01-10", newRiskFactors: [] }, "2026-10-03")).toBe("approved");
    expect(dpiaStatus({ approvedOn: "2025-10-03", reviewOn: "2026-10-03", newRiskFactors: [] }, "2026-10-03")).toBe("review_due");
  });

  it("is due for review early when the activity has new risk factors, but only once approved", () => {
    const newRiskFactors = ["Children's data"];
    expect(dpiaStatus({ approvedOn: "2026-01-10", reviewOn: "2027-01-10", newRiskFactors }, "2026-10-03")).toBe("review_due");
    expect(dpiaStatus({ approvedOn: null, reviewOn: null, newRiskFactors }, "2026-10-03")).toBe("draft");
  });
});

describe("pendingRiskFactors", () => {
  it("adds what an edit adds, once, and drops what it removes", () => {
    expect(pendingRiskFactors([], ["a"], ["a", "b"])).toEqual(["b"]);
    expect(pendingRiskFactors(["b"], ["a", "b"], ["a", "b", "c"])).toEqual(["b", "c"]);
    expect(pendingRiskFactors(["b"], ["a", "b"], ["a"])).toEqual([]);
    expect(pendingRiskFactors([], ["a"], ["a"])).toEqual([]);
  });

  it("keeps a waiting factor whose wording has changed since", () => {
    expect(pendingRiskFactors(["old wording"], ["new wording"], ["new wording"])).toEqual(["old wording"]);
  });
});

describe("reviewOnAfterEdit", () => {
  const before = { approvedOn: "2025-09-01", reviewOn: "2026-09-01" };

  it("moves an unchanged 12-month default with a corrected approval date", () => {
    expect(reviewOnAfterEdit(before, { ...before, approvedOn: "2025-09-11" })).toBe("2026-09-11");
    expect(reviewOnAfterEdit(before, before)).toBe("2026-09-01");
  });

  it("keeps a review date typed in from outside, or changed in this edit", () => {
    expect(reviewOnAfterEdit(before, { ...before, approvedOn: "2025-09-11", reviewOn: "2026-12-31" })).toBe("2026-12-31");
    const fromRecord = { approvedOn: "2025-09-01", reviewOn: "2026-12-31" };
    expect(reviewOnAfterEdit(fromRecord, { ...fromRecord, approvedOn: "2025-09-11" })).toBe("2026-12-31");
  });

  it("keeps a default explicitly re-entered unchanged", () => {
    expect(reviewOnAfterEdit(before, { ...before, approvedOn: "2025-09-11" }, true)).toBe("2026-09-01");
  });

  it("clears an untouched default when the approval date is removed", () => {
    expect(reviewOnAfterEdit(before, { approvedOn: null, reviewOn: "2026-09-01" })).toBeNull();
  });
});

describe("odpcReview", () => {
  const sent = { odpcConsultedOn: "2026-10-01", odpcRepliedOn: null };

  it("is null until the DPIA is sent", () => {
    expect(odpcReview({ odpcConsultedOn: null, odpcRepliedOn: null }, "2026-10-03")).toBeNull();
  });

  it("waits through the 60th day after sending, then counts silence", () => {
    expect(odpcReview(sent, "2026-10-01")).toEqual({ state: "waiting", lastDay: "2026-11-30", daysLeft: 60 });
    expect(odpcReview(sent, "2026-11-30")).toMatchObject({ state: "waiting", daysLeft: 0 });
    expect(odpcReview(sent, "2026-12-01")).toMatchObject({ state: "no_reply", lastDay: "2026-11-30" });
  });

  it("never treats a DPIA the ODPC replied to as unanswered", () => {
    const r = odpcReview({ ...sent, odpcRepliedOn: "2026-10-20" }, "2027-01-01");
    expect(r).toEqual({ state: "replied", repliedOn: "2026-10-20" });
  });

  it("sums up each state in a line", () => {
    const line = (repliedOn: string | null, today: string) => odpcReviewSummary(odpcReview({ ...sent, odpcRepliedOn: repliedOn }, today)!);
    expect(line(null, "2026-10-03")).toBe("ODPC has until 30 Nov 2026 to reply");
    expect(line(null, "2026-12-01")).toBe("No ODPC reply recorded in the 60 days to 30 Nov 2026");
    expect(line("2026-10-20", "2026-12-01")).toBe("ODPC replied on 20 Oct 2026");
  });
});

describe("approvalBlockers", () => {
  const base = { ...approvable, odpcConsultedOn: null, risks: [mitigated] };

  it("is empty for a complete DPIA", () => {
    expect(approvalBlockers(base)).toEqual([]);
  });

  it("lists each missing piece", () => {
    expect(approvalBlockers({ ...base, description: " ", necessity: "", approvedBy: "", risks: [] })).toHaveLength(4);
    expect(approvalBlockers({ ...base, risks: [{ ...mitigated, mitigation: "" }] })).toEqual([
      "Record the measures that address each risk.",
    ]);
  });

  it("blocks approval with high residual risk until the ODPC is consulted", () => {
    const high = { ...mitigated, residualLikelihood: "probable", residualSeverity: "severe" } as const;
    expect(approvalBlockers({ ...base, risks: [high] })[0]).toMatch(/Consult the ODPC/);
    expect(approvalBlockers({ ...base, risks: [high], odpcConsultedOn: "2026-09-01" })).toEqual([]);
  });
});

describe("parseDpiaForm", () => {
  it("keeps filled risk rows in order and drops blank spare rows", () => {
    const r = parseDpiaForm(
      form({ title: "Patient records" }, [
        { description: "First" },
        { description: "", mitigation: "" },
        { description: "Second", likelihood: "remote" },
      ]),
    );
    expect(r.success).toBe(true);
    expect(r.data!.risks.map((x) => [x.description, x.likelihood])).toEqual([
      ["First", "probable"],
      ["Second", "remote"],
    ]);
  });

  it("flags measures entered without a risk, against that row", () => {
    const r = parseDpiaForm(form({ title: "Patient records" }, [{ description: "First" }, { description: "", mitigation: "Locks" }]));
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => i.path[0])).toEqual([riskErrorKey(1)]);
  });

  it("saves a draft with nothing but a title", () => {
    const r = parseDpiaForm(form({ title: "CCTV" }));
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ approvedOn: null, reviewOn: null, risks: [] });
  });

  it("sets the review date 12 months after approval by default", () => {
    const r = parseDpiaForm(form({ ...approvable, approvedOn: "2026-10-03" }, [{}]));
    expect(r.success).toBe(true);
    expect(r.data!.reviewOn).toBe("2027-10-03");
  });

  it("follows a corrected approval date with the unchanged default review date", () => {
    const before = { approvedOn: "2024-01-01", reviewedOn: null, reviewOn: "2025-01-01" };
    const r = parseDpiaForm(
      form({ ...approvable, approvedOn: "2025-09-01", reviewOn: "2025-01-01" }, [{}]),
      "2026-10-03",
      before,
    );
    expect(r.success).toBe(true);
    expect(r.data!.reviewOn).toBe("2026-09-01");
  });

  it("keeps a review date explicitly re-entered unchanged on an approval edit", () => {
    const before = { approvedOn: "2025-09-01", reviewedOn: null, reviewOn: "2026-09-01" };
    const r = parseDpiaForm(
      form({ ...approvable, approvedOn: "2025-09-11", reviewOn: "2026-09-01", reviewOnEdited: "1" }, [{}]),
      "2026-10-03",
      before,
    );
    expect(r.success).toBe(true);
    expect(r.data!.reviewOn).toBe("2026-09-01");
  });

  it("counts the next review from the last one once there has been one", () => {
    const before = { approvedOn: "2026-01-02", reviewedOn: null, reviewOn: "2027-01-02" };
    const save = (fields: Record<string, string>) =>
      parseDpiaForm(form({ ...approvable, approvedOn: "2026-01-02", reviewedOn: "2027-01-02", ...fields }, [{}]), "2027-01-02", before);
    expect(save({ reviewOn: "2027-01-02" }).data).toMatchObject({ approvedOn: "2026-01-02", reviewedOn: "2027-01-02", reviewOn: "2028-01-02" });
    expect(save({ reviewOn: "" }).data!.reviewOn).toBe("2028-01-02");
    expect(save({ reviewOn: "2027-07-01" }).data!.reviewOn).toBe("2027-07-01");
    expect(save({ reviewOn: "2027-01-02", reviewOnEdited: "1" }).error!.issues.map((i) => i.path[0])).toEqual(["reviewOn"]);
  });

  it("refuses a last review in the future, before the approval, or of a draft", () => {
    const errors = (fields: Record<string, string>) =>
      parseDpiaForm(form({ ...approvable, ...fields }, [{}]), "2027-01-02").error?.issues.map((i) => i.path[0]);
    expect(errors({ approvedOn: "2026-01-02", reviewedOn: "2027-01-03" })).toEqual(["reviewedOn"]);
    expect(errors({ approvedOn: "2026-01-02", reviewedOn: "2026-01-01" })).toEqual(["reviewedOn"]);
    expect(errors({ reviewedOn: "2026-06-01" })).toEqual(["reviewedOn"]);
    expect(errors({ approvedOn: "2026-01-02", reviewedOn: "soon" })).toEqual(["reviewedOn"]);
  });

  it("clears an untouched default review date when approval is removed", () => {
    const before = { approvedOn: "2025-09-01", reviewedOn: null, reviewOn: "2026-09-01" };
    const r = parseDpiaForm(form({ title: "CCTV", approvedOn: "", reviewOn: "2026-09-01" }, [{}]), "2026-10-03", before);
    expect(r.success).toBe(true);
    expect(r.data!.reviewOn).toBeNull();
  });

  it("reports approval blockers when a title error fails field validation first", () => {
    const r = parseDpiaForm(form({ title: "ab", approvedOn: "2026-10-03" }));
    expect(r.success).toBe(false);
    const keys = new Set(r.error!.issues.map((i) => i.path[0]));
    expect(keys).toContain("title");
    expect(keys).toContain("approvedOn");
  });

  it("refuses approval while blockers remain, reporting them on the approval date", () => {
    const r = parseDpiaForm(form({ title: "CCTV", approvedOn: "2026-10-03" }));
    expect(r.success).toBe(false);
    const messages = r.error!.issues.filter((i) => i.path[0] === "approvedOn").map((i) => i.message);
    expect(messages).toContain("Record who approved the DPIA.");
    expect(messages).toContain("Identify at least one risk to the people whose data you process.");
  });

  it("reports approval blockers alongside other errors on the first submit", () => {
    const r = parseDpiaForm(form({ title: "CCTV", approvedOn: "2026-10-03" }, [{ description: "", mitigation: "Locks" }]));
    expect(r.success).toBe(false);
    const keys = new Set(r.error!.issues.map((i) => i.path[0]));
    expect(keys).toContain(riskErrorKey(0));
    expect(keys).toContain("approvedOn");
  });

  it("needs an ODPC reply to have a date, what it said and an earlier sent date", () => {
    const errors = (fields: Record<string, string>) =>
      parseDpiaForm(form({ title: "CCTV", ...fields }), "2026-12-01").error?.issues.map((i) => i.path[0]) ?? [];
    expect(errors({ odpcConsultedOn: "2026-10-01", odpcRepliedOn: "2026-10-20", odpcReply: "Add signs" })).toEqual([]);
    expect(errors({ odpcConsultedOn: "2026-10-01", odpcRepliedOn: "2026-10-20" })).toEqual(["odpcReply"]);
    expect(errors({ odpcConsultedOn: "2026-10-01", odpcReply: "Add signs" })).toEqual(["odpcRepliedOn"]);
    expect(errors({ odpcRepliedOn: "2026-10-20", odpcReply: "Add signs" })).toEqual(["odpcConsultedOn"]);
    expect(errors({ odpcConsultedOn: "2026-10-21", odpcRepliedOn: "2026-10-20", odpcReply: "Add signs" })).toEqual(["odpcRepliedOn"]);
    expect(errors({ odpcConsultedOn: "2026-10-01", odpcRepliedOn: "2026-12-02", odpcReply: "Add signs" })).toEqual(["odpcRepliedOn"]);
  });

  it("lets a DPIA be sent to the ODPC after approval, unless a risk is still high", () => {
    const parse = (risk: Partial<RiskInput>) =>
      parseDpiaForm(form({ ...approvable, approvedOn: "2026-10-03", odpcConsultedOn: "2026-10-10" }, [risk]), "2026-12-01");
    expect(parse({}).success).toBe(true);
    expect(parse({ residualLikelihood: "probable", residualSeverity: "severe" }).error!.issues.map((i) => i.path[0])).toEqual(["odpcConsultedOn"]);
  });

  it("rejects bad dates and a review date before approval", () => {
    expect(parseDpiaForm(form({ title: "CCTV", reviewOn: "2026-02-30" })).success).toBe(false);
    const r = parseDpiaForm(form({ ...approvable, approvedOn: "2026-10-03", reviewOn: "2026-10-01" }, [{}]));
    expect(r.error!.issues.map((i) => i.path[0])).toEqual(["reviewOn"]);
  });
});

describe("templates", () => {
  it("have unique ids and complete risks", () => {
    expect(new Set(DPIA_TEMPLATES.map((t) => t.id)).size).toBe(DPIA_TEMPLATES.length);
    for (const t of DPIA_TEMPLATES) {
      expect(t.risks.length, t.id).toBeGreaterThan(0);
      expect(approvalBlockers({ ...t, approvedBy: "X", odpcConsultedOn: null }), t.id).toEqual([]);
    }
  });

  it("point at RoPA templates that exist", () => {
    const ropaIds = new Set(ACTIVITY_TEMPLATES.map((t) => t.id));
    for (const t of DPIA_TEMPLATES) if (t.activityTemplateId) expect(ropaIds.has(t.activityTemplateId), t.id).toBe(true);
  });

  it("cover every RoPA template that screening flags for a DPIA", () => {
    const covered = new Set(DPIA_TEMPLATES.map((t) => t.activityTemplateId));
    const flagged = ACTIVITY_TEMPLATES.filter((t) => t.systematicMonitoring || (t.sensitiveCategories.length > 0 && t.involvesChildren));
    for (const t of flagged) expect(covered.has(t.id), t.id).toBe(true);
  });

  it("offer at least one template to every sector", () => {
    for (const s of SECTOR_KEYS) expect(dpiaTemplatesForSector(s).length, s).toBeGreaterThan(0);
  });
});

describe("draftDpia", () => {
  const activity: ActivityInput & { templateId: string | null } = {
    name: "Visitor app",
    purpose: "Sign visitors in",
    lawfulBasis: "legitimate_interests",
    role: "controller",
    provision: "",
    dataSubjects: ["Visitors"],
    dataCategories: ["Name", "Photo"],
    sensitiveCategories: ["Biometric data"],
    sensitiveDataGround: null,
    sensitiveDataBasis: "",
    healthDataCondition: null,
    sensitiveDataSafeguards: "",
    indirectCollection: false,
    indirectSources: "",
    indirectCollectionGrounds: [],
    indirectCollectionNotice: "",
    recipients: "App vendor",
    crossBorder: true,
    transferCountries: "Ireland",
    transferSafeguards: "",
    kenyaDataPurpose: null,
    kenyaHosting: null,
    kenyaDataCentre: "",
    retentionPeriod: "6 months",
    retentionLength: null,
    retentionUnit: null,
    retentionFrom: "",
    securityMeasures: "",
    systems: "Visitor app",
    owner: "",
    largeScale: false,
    systematicMonitoring: false,
    largeScaleReuse: false,
    combinesDatasets: false,
    vulnerableGroups: false,
    newTechnology: false,
    limitsRights: false,
    riskIncreased: false,
    involvesChildren: false,
    childAgeCheck: "",
    childCounselling: false,
    parentalConsent: "",
    childSafeguards: "",
    automatedDecisions: false,
    automatedDecisionGround: null,
    automatedDecisionLogic: "",
    automatedDecisionReview: "",
    automatedDecisionChecks: "",
    usesAi: false,
    aiSystem: "",
    aiRisk: null,
    aiNotice: "",
    aiTrainingData: "",
    aiReviewer: "",
    aiAssessedOn: null,
    directMarketing: false,
    marketingGround: null,
    marketingChannels: "",
    marketingOptOut: "",
    marketingOptOutRecords: "",
    templateId: null,
  };

  it("uses the template that matches the activity's RoPA template", () => {
    const d = draftDpia({ ...activity, name: "Cameras", templateId: "cctv" }, undefined);
    expect(d.templateId).toBe("cctv");
    expect(d.title).toBe("Cameras");
    expect(d.risks).toEqual(getDpiaTemplate("cctv")!.risks);
    expect(d.description).toContain("Whose data: Visitors.");
  });

  it("otherwise starts from the RoPA entry and its screening flags", () => {
    const d = draftDpia(activity, undefined);
    expect(d.templateId).toBeNull();
    expect(d.purposes).toBe("Sign visitors in");
    expect(d.necessity).toBe("Lawful basis: Legitimate interests of the controller or a third party.");
    expect(d.description).toContain("Transferred outside Kenya: Ireland.");
    const risks = d.risks.map((r) => r.description).join("\n");
    expect(risks).toMatch(/Sensitive data \(biometric data\)/);
    expect(risks).toMatch(/outside Kenya \(Ireland\)/);
    expect(risks).toMatch(/kept longer than needed/);
    // Measures are left for the organisation to fill in, so a fresh draft can't be approved as is.
    expect(d.risks.every((r) => r.mitigation === "")).toBe(true);
  });

  it("adds the risk of automated decisions, with or without a template", () => {
    const automated = { ...activity, automatedDecisions: true, automatedDecisionLogic: "Flags repeat visitors for a search" };
    const fresh = draftDpia(automated, undefined);
    expect(fresh.risks[0].description).toMatch(/automated decision/);
    expect(fresh.risks[0].mitigation).toBe("");
    expect(fresh.description).toContain("Decisions taken by automated means alone: Flags repeat visitors for a search");
    const templated = draftDpia({ ...automated, templateId: "cctv" }, undefined);
    expect(templated.risks[0].description).toMatch(/automated decision/);
    expect(templated.risks.slice(1)).toEqual(getDpiaTemplate("cctv")!.risks);
    expect(draftDpia(activity, undefined).risks.map((r) => r.description).join(" ")).not.toMatch(/automated decision/);
  });

  it("carries what the record says about AI into the description", () => {
    const d = draftDpia({ ...activity, usesAi: true, aiSystem: "Face matching by Acme", aiReviewer: "Guard on duty" }, undefined);
    expect(d.description).toContain("Uses AI: Face matching by Acme");
    expect(d.description).toContain("Who checks its results: Guard on duty");
    expect(d.description).not.toContain("training data");
  });

  it.each([
    ["usesAi", /wrong or unfair results/],
    ["vulnerableGroups", /vulnerable groups/],
    ["largeScaleReuse", /not told about/],
    ["combinesDatasets", /Combining data/],
    ["newTechnology", /New technology/],
    ["limitsRights", /exercise a right/],
    ["riskIncreased", /change to the processing/],
  ] as const)("adds the risk for %s once, with or without a template", (flag, expected) => {
    for (const templateId of [null, "cctv"]) {
      const before = draftDpia({ ...activity, templateId }, undefined).risks;
      const after = draftDpia({ ...activity, templateId, [flag]: true }, undefined).risks;
      const added = after.filter((r) => !before.some((b) => b.description === r.description));
      expect(added).toHaveLength(1);
      expect(added[0].description).toMatch(expected);
      expect(after).toHaveLength(before.length + 1);
      expect(after).toEqual(expect.arrayContaining(before));
    }
  });

  it("starts new processing from a template or blank", () => {
    expect(draftDpia(null, getDpiaTemplate("biometric-attendance"))).toMatchObject({
      title: "Biometric staff attendance",
      templateId: "biometric-attendance",
    });
    expect(draftDpia(null, undefined)).toEqual({
      title: "New processing",
      templateId: null,
      description: "",
      purposes: "",
      necessity: "",
      risks: [],
    });
  });
});
