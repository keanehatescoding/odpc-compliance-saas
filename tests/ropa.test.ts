import { describe, expect, it } from "vitest";
import { SECTOR_KEYS } from "@/lib/dpa";
import { screeningRisks } from "@/lib/dpia";
import { sensitiveDataIssues } from "@/lib/sensitive-data";
import {
  ACTIVITY_TEMPLATES,
  activityFormSchema,
  activityToSave,
  dpiaRecommended,
  dpiaTriggers,
  parseActivityForm,
  ropaToCsv,
  templatesForSector,
} from "@/lib/ropa";

function form(entries: Record<string, string | string[]>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) for (const x of [v].flat()) fd.append(k, x);
  return fd;
}

const valid = {
  name: "Payroll",
  purpose: "Pay staff salaries",
  lawfulBasis: "contract",
  role: "controller",
  dataSubjects: "Employees, Next of kin",
  dataCategories: "Name\nKRA PIN\n\nBank details",
  retentionPeriod: "7 years",
};

describe("parseActivityForm", () => {
  it("splits list fields on commas and newlines", () => {
    const r = parseActivityForm(form(valid));
    expect(r.success).toBe(true);
    expect(r.data!.dataSubjects).toEqual(["Employees", "Next of kin"]);
    expect(r.data!.dataCategories).toEqual(["Name", "KRA PIN", "Bank details"]);
    expect(r.data!.crossBorder).toBe(false);
  });

  it("reads checkboxes and multi-selects", () => {
    const r = parseActivityForm(
      form({
        ...valid,
        crossBorder: "on",
        transferCountries: "South Africa",
        sensitiveCategories: ["Health status", "Biometric data"],
      }),
    );
    expect(r.data!.crossBorder).toBe(true);
    expect(r.data!.sensitiveCategories).toEqual(["Health status", "Biometric data"]);
  });

  it("requires destination countries for cross-border transfers", () => {
    const r = parseActivityForm(form({ ...valid, crossBorder: "on" }));
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => i.path.join("."))).toContain("transferCountries");
  });

  it("reads what allows the sensitive data and who handles the health data", () => {
    const r = parseActivityForm(
      form({
        ...valid,
        sensitiveCategories: ["Health status"],
        sensitiveDataGround: "obligations",
        sensitiveDataBasis: " Employment Act, 2007 ",
        healthDataCondition: "confidentiality",
        sensitiveDataSafeguards: "Locked HR file",
      }),
    );
    expect(r.data).toMatchObject({
      sensitiveDataGround: "obligations",
      sensitiveDataBasis: "Employment Act, 2007",
      healthDataCondition: "confidentiality",
      sensitiveDataSafeguards: "Locked HR file",
    });
    const blank = parseActivityForm(form(valid));
    expect(blank.data).toMatchObject({ sensitiveDataGround: null, healthDataCondition: null, sensitiveDataBasis: "", sensitiveDataSafeguards: "" });
  });

  it("rejects a sensitive data ground or health condition the Act doesn't list", () => {
    const r = parseActivityForm(form({ ...valid, sensitiveCategories: ["Health status"], sensitiveDataGround: "consent", healthDataCondition: "anyone" }));
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => i.path.join("."))).toEqual(expect.arrayContaining(["sensitiveDataGround", "healthDataCondition"]));
  });

  it("reads where the data comes from and keeps the s.28(2) grounds in the Act's order", () => {
    const r = parseActivityForm(
      form({
        ...valid,
        indirectCollection: "on",
        indirectSources: " Next of kin, from the employee ",
        indirectCollectionGrounds: ["no_prejudice", "consent"],
        indirectCollectionNotice: "Employees tell them",
      }),
    );
    expect(r.data).toMatchObject({
      indirectCollection: true,
      indirectSources: "Next of kin, from the employee",
      indirectCollectionGrounds: ["consent", "no_prejudice"],
      indirectCollectionNotice: "Employees tell them",
    });
    expect(parseActivityForm(form(valid)).data).toMatchObject({ indirectCollection: false, indirectCollectionGrounds: [] });
  });

  it("rejects a ground for collecting from others that s.28(2) doesn't list", () => {
    const r = parseActivityForm(form({ ...valid, indirectCollection: "on", indirectCollectionGrounds: ["consent", "convenience"] }));
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => i.path[0])).toContain("indirectCollectionGrounds");
  });

  it("rejects sensitive categories outside the statutory list", () => {
    const r = parseActivityForm(form({ ...valid, sensitiveCategories: ["Health status", "Shoe size"] }));
    expect(r.success).toBe(false);
  });

  it("reads the automated decision details, and leaves the ground empty when none is chosen", () => {
    const r = parseActivityForm(
      form({
        ...valid,
        automatedDecisions: "on",
        automatedDecisionGround: "contract",
        automatedDecisionLogic: " A model scores the application ",
        automatedDecisionReview: "Reply to the decision email",
        automatedDecisionChecks: "Monthly review of declines",
      }),
    );
    expect(r.data).toMatchObject({
      automatedDecisions: true,
      automatedDecisionGround: "contract",
      automatedDecisionLogic: "A model scores the application",
      automatedDecisionReview: "Reply to the decision email",
      automatedDecisionChecks: "Monthly review of declines",
    });
    const plain = parseActivityForm(form(valid));
    expect(plain.data).toMatchObject({ automatedDecisions: false, automatedDecisionGround: null, automatedDecisionLogic: "" });
  });

  it("reads the direct marketing details, and leaves the ground empty when none is chosen", () => {
    const r = parseActivityForm(
      form({
        ...valid,
        directMarketing: "on",
        marketingGround: "consent",
        marketingChannels: " Offers by SMS ",
        marketingOptOut: "Reply STOP",
        marketingOptOutRecords: "Unsubscribe list in the CRM",
      }),
    );
    expect(r.data).toMatchObject({
      directMarketing: true,
      marketingGround: "consent",
      marketingChannels: "Offers by SMS",
      marketingOptOut: "Reply STOP",
      marketingOptOutRecords: "Unsubscribe list in the CRM",
    });
    const plain = parseActivityForm(form(valid));
    expect(plain.data).toMatchObject({ directMarketing: false, marketingGround: null, marketingChannels: "" });
    const bad = parseActivityForm(form({ ...valid, directMarketing: "on", marketingGround: "legitimate_interests" }));
    expect(bad.error!.issues.map((i) => i.path.join("."))).toContain("marketingGround");
  });

  it("only accepts a listed ground for automated decisions", () => {
    const r = parseActivityForm(form({ ...valid, automatedDecisions: "on", automatedDecisionGround: "convenience" }));
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => i.path.join("."))).toContain("automatedDecisionGround");
  });

  it("reports the transfer error alongside other field errors", () => {
    const r = parseActivityForm(form({ ...valid, retentionPeriod: "", crossBorder: "on" }));
    expect(r.error!.issues.map((i) => i.path.join("."))).toEqual(
      expect.arrayContaining(["retentionPeriod", "transferCountries"]),
    );
  });

  it("reads the retention period as a length, and leaves it out when blank", () => {
    const r = parseActivityForm(form({ ...valid, retentionLength: " 7 ", retentionUnit: "years", retentionFrom: "the end of employment" }));
    expect(r.data).toMatchObject({ retentionLength: 7, retentionUnit: "years", retentionFrom: "the end of employment" });
    const blank = parseActivityForm(form({ ...valid, retentionLength: "", retentionUnit: "" }));
    expect(blank.data).toMatchObject({ retentionLength: null, retentionUnit: null, retentionFrom: "" });
  });

  it("needs the length and the unit together", () => {
    const paths = (entries: Record<string, string>) =>
      parseActivityForm(form({ ...valid, ...entries })).error?.issues.map((i) => i.path.join("."));
    expect(paths({ retentionLength: "7" })).toEqual(["retentionUnit"]);
    expect(paths({ retentionUnit: "years" })).toEqual(["retentionLength"]);
    expect(paths({ retentionFrom: "the end of employment" })).toEqual(["retentionLength"]);
  });

  it("takes a whole number above zero, up to a hundred years", () => {
    const ok = (retentionLength: string, retentionUnit: string) =>
      parseActivityForm(form({ ...valid, retentionLength, retentionUnit })).success;
    expect(ok("0", "days")).toBe(false);
    expect(ok("2.5", "years")).toBe(false);
    expect(ok("-1", "months")).toBe(false);
    expect(ok("100", "years")).toBe(true);
    expect(ok("101", "years")).toBe(false);
    expect(ok("1200", "months")).toBe(true);
    expect(ok("1201", "months")).toBe(false);
    expect(ok("36525", "days")).toBe(true);
    expect(ok("36526", "days")).toBe(false);
    expect(ok("7", "decades")).toBe(false);
  });

  it("rejects unknown lawful bases and empty subject lists", () => {
    const r = parseActivityForm(form({ ...valid, lawfulBasis: "because", dataSubjects: " , " }));
    expect(r.success).toBe(false);
    const paths = r.error!.issues.map((i) => i.path.join("."));
    expect(paths).toEqual(expect.arrayContaining(["lawfulBasis", "dataSubjects"]));
  });
});

describe("DPIA screening", () => {
  const plain = {
    sensitiveCategories: [],
    crossBorder: false,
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
    usesAi: false,
    aiRisk: null,
  };

  it("does not flag ordinary processing", () => {
    expect(dpiaTriggers(plain)).toEqual([]);
    expect(dpiaRecommended(plain)).toBe(false);
  });

  // Every item reg. 49(1) lists is high risk in itself.
  it.each([
    ["automated decisions", { automatedDecisions: true }, "a"],
    ["large-scale use for a new purpose", { largeScaleReuse: true }, "b"],
    ["biometric data", { sensitiveCategories: ["Biometric data"] }, "c"],
    ["genetic data", { sensitiveCategories: ["Genetic data"] }, "c"],
    ["a change that may raise the risk", { riskIncreased: true }, "d"],
    ["sensitive data", { sensitiveCategories: ["Health status"] }, "e"],
    ["children's data", { involvesChildren: true }, "e"],
    ["vulnerable groups", { vulnerableGroups: true }, "e"],
    ["combined datasets", { combinesDatasets: true }, "f"],
    ["large-scale processing", { largeScale: true }, "g"],
    ["systematic monitoring", { systematicMonitoring: true }, "h"],
    ["new technology", { newTechnology: true }, "i"],
    ["preventing people from using a right", { limitsRights: true }, "j"],
  ])("flags %s on its own", (_, flags, paragraph) => {
    const a = { ...plain, ...flags };
    expect(dpiaRecommended(a)).toBe(true);
    expect(dpiaTriggers(a)).toEqual([expect.stringContaining(`(reg. 49(1)(${paragraph}))`)]);
  });

  it("flags a high-risk use of AI on its own, and no other use", () => {
    const high = { ...plain, usesAi: true, aiRisk: "high" as const };
    expect(dpiaRecommended(high)).toBe(true);
    expect(dpiaTriggers(high)).toEqual(["High-risk use of AI (ODPC guidance, November 2026)"]);
    for (const aiRisk of ["lower", null] as const) expect(dpiaTriggers({ ...high, aiRisk })).toEqual([]);
  });

  it("names biometric and genetic data apart from other sensitive data", () => {
    expect(dpiaTriggers({ ...plain, sensitiveCategories: ["Biometric data", "Genetic data", "Health status"] })).toEqual([
      "Biometric data (reg. 49(1)(c))",
      "Genetic data (reg. 49(1)(c))",
      "Sensitive personal data (reg. 49(1)(e))",
    ]);
  });

  it("shows a transfer outside Kenya as a risk factor, but not as a reason on its own", () => {
    const transfer = { ...plain, crossBorder: true };
    expect(dpiaTriggers(transfer)).toEqual(["Transfer of personal data outside Kenya"]);
    expect(dpiaRecommended(transfer)).toBe(false);
    expect(dpiaTriggers({ ...transfer, involvesChildren: true })).toHaveLength(2);
  });

  it("reads the screening questions from the form", () => {
    const keys = ["largeScaleReuse", "combinesDatasets", "vulnerableGroups", "newTechnology", "limitsRights", "riskIncreased"] as const;
    const unticked = parseActivityForm(form(valid)).data!;
    const ticked = parseActivityForm(form({ ...valid, ...Object.fromEntries(keys.map((k) => [k, "on"])) })).data!;
    for (const k of keys) {
      expect(unticked[k], k).toBe(false);
      expect(ticked[k], k).toBe(true);
      // Each question also gives a new DPIA a risk to start from.
      const before = screeningRisks({ ...unticked, templateId: null }).length;
      expect(screeningRisks({ ...unticked, [k]: true, templateId: null }).length, k).toBe(before + 1);
    }
  });
});

describe("activityToSave", () => {
  const parsed = () =>
    parseActivityForm(
      form({
        ...valid,
        crossBorder: "on",
        transferCountries: "Ireland",
        transferSafeguards: "Contract clauses",
        automatedDecisions: "on",
        automatedDecisionGround: "consent",
        automatedDecisionLogic: "Scores applicants",
        automatedDecisionReview: "Email us",
        automatedDecisionChecks: "Quarterly audit",
        directMarketing: "on",
        marketingGround: "law",
        marketingChannels: "SMS",
        marketingOptOut: "Reply STOP",
        marketingOptOutRecords: "CRM",
        sensitiveCategories: ["Health status", "Biometric data"],
        sensitiveDataGround: "obligations",
        sensitiveDataBasis: "Employment Act, 2007",
        healthDataCondition: "confidentiality",
        sensitiveDataSafeguards: "Locked HR file",
        indirectCollection: "on",
        indirectSources: "Next of kin, from the employee",
        indirectCollectionGrounds: ["no_prejudice"],
        indirectCollectionNotice: "Employees tell them",
      }),
    ).data!;

  it("keeps the details of what is ticked", () => {
    expect(activityToSave(parsed())).toEqual(parsed());
  });

  it("drops the transfer, automated decision and marketing details when their boxes aren't ticked", () => {
    const saved = activityToSave({ ...parsed(), crossBorder: false, automatedDecisions: false, directMarketing: false });
    expect(saved).toMatchObject({
      transferCountries: "",
      transferSafeguards: "",
      automatedDecisionGround: null,
      automatedDecisionLogic: "",
      automatedDecisionReview: "",
      automatedDecisionChecks: "",
      marketingGround: null,
      marketingChannels: "",
      marketingOptOut: "",
      marketingOptOutRecords: "",
    });
  });

  it("drops where the data comes from when collection from others isn't ticked", () => {
    expect(activityToSave({ ...parsed(), indirectCollection: false })).toMatchObject({
      indirectSources: "",
      indirectCollectionGrounds: [],
      indirectCollectionNotice: "",
    });
  });

  it("drops the sensitive data details when no sensitive category is ticked", () => {
    expect(activityToSave({ ...parsed(), sensitiveCategories: [] })).toMatchObject({
      sensitiveDataGround: null,
      sensitiveDataBasis: "",
      healthDataCondition: null,
      sensitiveDataSafeguards: "",
    });
  });

  it("drops only the health condition when health status isn't ticked", () => {
    expect(activityToSave({ ...parsed(), sensitiveCategories: ["Biometric data"] })).toMatchObject({
      sensitiveDataGround: "obligations",
      sensitiveDataBasis: "Employment Act, 2007",
      healthDataCondition: null,
      sensitiveDataSafeguards: "Locked HR file",
    });
  });
});

describe("the AI details", () => {
  const answers = {
    ...valid,
    usesAi: "on",
    aiSystem: " Chatbot by Acme ",
    aiRisk: "lower",
    aiNotice: "A chatbot answers first",
    aiTrainingData: "The provider's own data",
    aiReviewer: "Front office",
    aiAssessedOn: "2026-11-30",
  };

  it("are read from the form, and dropped when the box is unticked", () => {
    const { data } = parseActivityForm(form(answers));
    expect(data).toMatchObject({ usesAi: true, aiSystem: "Chatbot by Acme", aiRisk: "lower", aiAssessedOn: "2026-11-30" });
    expect(activityToSave(data!)).toMatchObject({ aiSystem: "Chatbot by Acme", aiReviewer: "Front office" });
    expect(activityToSave({ ...data!, usesAi: false })).toMatchObject({
      aiSystem: "",
      aiRisk: null,
      aiNotice: "",
      aiTrainingData: "",
      aiReviewer: "",
      aiAssessedOn: null,
    });
  });

  it("only take a real date that isn't in the future", () => {
    for (const aiAssessedOn of ["2026-02-30", "9999-01-01"]) {
      const r = parseActivityForm(form({ ...answers, aiAssessedOn }));
      expect(r.error!.issues.map((i) => i.path.join("."))).toEqual(["aiAssessedOn"]);
    }
  });
});

describe("ropaToCsv", () => {
  it("quotes cells, escapes quotes and neutralises formulas", () => {
    const [tpl] = ACTIVITY_TEMPLATES;
    const csv = ropaToCsv([{ ...tpl, name: '=HYPERLINK("x")', purpose: 'He said "hi"' }]);
    expect(csv.startsWith("﻿")).toBe(true);
    const lines = csv.trim().split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain(`"'=HYPERLINK(""x"")"`);
    expect(lines[1]).toContain(`"He said ""hi"""`);
  });

  it("says whether an activity takes automated decisions, and on what ground", () => {
    const [tpl] = ACTIVITY_TEMPLATES;
    const header = ropaToCsv([]).trim().slice(1).split(",");
    const row = (a: typeof tpl) => ropaToCsv([a]).trim().split("\r\n")[1];
    const col = header.indexOf('"Automated decisions"');
    expect(col).toBeGreaterThan(-1);
    expect(row(tpl)).toContain('"No"');
    expect(row({ ...tpl, automatedDecisions: true })).toContain('"Yes: ground not recorded"');
    expect(row({ ...tpl, automatedDecisions: true, automatedDecisionGround: "contract", automatedDecisionLogic: "Scores loans" })).toContain(
      '"Yes: Necessary to enter into or carry out a contract with the person","Scores loans"',
    );
  });

  it("says whether an activity is used for direct marketing, on what ground and how people opt out", () => {
    const tpl = ACTIVITY_TEMPLATES.find((t) => t.id === "marketing")!;
    const header = ropaToCsv([]).trim().slice(1).split(",");
    expect(header).toEqual(expect.arrayContaining(['"Direct marketing"', '"How people opt out of marketing"', '"Where marketing opt-outs are kept"']));
    const row = (a: typeof tpl) => ropaToCsv([a]).trim().split("\r\n")[1];
    expect(row(tpl)).toContain(`"Yes: The person's express consent","${tpl.marketingChannels}","${tpl.marketingOptOut}"`);
    expect(row({ ...tpl, marketingGround: null })).toContain('"Yes: ground not recorded"');
  });

  it("says what allows the sensitive data and who handles the health data", () => {
    const tpl = ACTIVITY_TEMPLATES.find((t) => t.id === "patient-records")!;
    const header = ropaToCsv([]).trim().slice(1).split(",");
    const at = header.indexOf('"Sensitive personal data"');
    expect(header.slice(at, at + 5)).toEqual([
      '"Sensitive personal data"',
      '"What allows the sensitive data (s.45)"',
      '"What the s.45 ground rests on"',
      '"Who handles the health data (s.46)"',
      '"Sensitive data safeguards"',
    ]);
    const row = (a: typeof tpl) => ropaToCsv([a]).trim().split("\r\n")[1];
    expect(row(tpl)).toContain(
      `"Needed to carry out your obligations, or exercise your or the person's specific rights (s.45(c)(ii))","${tpl.sensitiveDataBasis}","By or under the responsibility of a health care provider (s.46(1)(a))"`,
    );
    expect(row({ ...tpl, sensitiveDataGround: null, healthDataCondition: null })).toContain(`"Not recorded","${tpl.sensitiveDataBasis}","Not recorded"`);
    // A processor isn't asked for the ground, but keeps one it has recorded.
    expect(row({ ...tpl, role: "processor", sensitiveDataGround: null })).toContain(`"For the controller to say","${tpl.sensitiveDataBasis}"`);
    expect(row({ ...tpl, role: "processor" })).toContain(`"Needed to carry out your obligations, or exercise your or the person's specific rights (s.45(c)(ii))"`);
    const plain = ACTIVITY_TEMPLATES.find((t) => t.id === "cctv")!;
    expect(row(plain)).toContain('"None","","","",""');
  });

  it("says where data that isn't from the person comes from, what allows it and how people are told", () => {
    const tpl = ACTIVITY_TEMPLATES.find((t) => t.id === "credit-scoring")!;
    const header = ropaToCsv([]).trim().slice(1).split(",");
    const at = header.indexOf('"Collected from others"');
    expect(header.slice(at, at + 3)).toEqual([
      '"Collected from others"',
      '"What allows collecting it from others (s.28(2))"',
      '"How people are told it came from others"',
    ]);
    const row = (a: typeof tpl) => ropaToCsv([a]).trim().split("\r\n")[1];
    expect(row(tpl)).toContain(
      `"Yes: ${tpl.indirectSources}","The person consented to it being collected from another source","${tpl.indirectCollectionNotice}"`,
    );
    expect(row({ ...tpl, indirectSources: "", indirectCollectionGrounds: [] })).toContain('"Yes: sources not recorded","Not recorded"');
    expect(row({ ...tpl, role: "processor", indirectCollectionGrounds: [] })).toContain('"For the controller to say"');
    expect(row({ ...tpl, indirectCollection: false })).toContain('"No","",""');
  });
});

describe("templates", () => {
  it("are all valid against the form schema", () => {
    for (const t of ACTIVITY_TEMPLATES) {
      const r = activityFormSchema.safeParse({
        ...t,
        dataSubjects: t.dataSubjects.join(","),
        dataCategories: t.dataCategories.join(","),
        crossBorder: String(t.crossBorder),
        indirectCollection: String(t.indirectCollection),
        largeScale: String(t.largeScale),
        systematicMonitoring: String(t.systematicMonitoring),
        largeScaleReuse: String(t.largeScaleReuse),
        combinesDatasets: String(t.combinesDatasets),
        vulnerableGroups: String(t.vulnerableGroups),
        newTechnology: String(t.newTechnology),
        limitsRights: String(t.limitsRights),
        riskIncreased: String(t.riskIncreased),
        involvesChildren: String(t.involvesChildren),
        childCounselling: String(t.childCounselling),
        automatedDecisions: String(t.automatedDecisions),
        automatedDecisionGround: t.automatedDecisionGround ?? "",
        usesAi: String(t.usesAi),
        aiRisk: t.aiRisk ?? "",
        aiAssessedOn: t.aiAssessedOn ?? "",
        directMarketing: String(t.directMarketing),
        marketingGround: t.marketingGround ?? "",
        sensitiveDataGround: t.sensitiveDataGround ?? "",
        healthDataCondition: t.healthDataCondition ?? "",
        retentionLength: t.retentionLength?.toString() ?? "",
        retentionUnit: t.retentionUnit ?? "",
        kenyaDataPurpose: t.kenyaDataPurpose ?? "",
        kenyaHosting: t.kenyaHosting ?? "",
      });
      expect(r.success, `${t.id}: ${r.error?.message}`).toBe(true);
    }
  });

  it("say whether the data is required, unless they rely on consent", () => {
    const unanswered = ACTIVITY_TEMPLATES.filter((t) => t.lawfulBasis !== "consent" && !t.provision);
    expect(unanswered.map((t) => t.id)).toEqual([]);
  });

  it("say what allows any sensitive data they hold and how it's protected", () => {
    const sensitive = ACTIVITY_TEMPLATES.filter((t) => t.sensitiveCategories.length > 0);
    expect(sensitive.length).toBeGreaterThan(0);
    for (const t of sensitive) {
      // Who handles health data outside a clinic is for the organisation to say, so that's the only gap left.
      expect(sensitiveDataIssues(t).filter((i) => i !== "no_health_condition"), t.id).toEqual([]);
    }
    expect(sensitiveDataIssues(ACTIVITY_TEMPLATES.find((t) => t.id === "patient-records")!)).toEqual([]);
    expect(ACTIVITY_TEMPLATES.filter((t) => t.sensitiveCategories.length === 0 && (t.sensitiveDataGround || t.sensitiveDataSafeguards)).map((t) => t.id)).toEqual([]);
  });

  it("have unique ids and cover every sector", () => {
    expect(new Set(ACTIVITY_TEMPLATES.map((t) => t.id)).size).toBe(ACTIVITY_TEMPLATES.length);
    for (const s of SECTOR_KEYS) expect(templatesForSector(s).length).toBeGreaterThan(0);
  });
});
