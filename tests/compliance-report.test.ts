import { describe, expect, it } from "vitest";
import {
  buildComplianceReport,
  type ReportActivity,
  type ReportBreach,
  type ReportAssessment,
  type ReportConsent,
  type ReportDisposal,
  type ReportInput,
  type ReportSharing,
  type ReportTransfer,
  type ReportPolicy,
  type ReportProcessor,
  type ReportSectionKey,
  type ReportTraining,
} from "@/lib/compliance-report";

// 10 Oct 2026, 09:00 in Nairobi.
const now = new Date("2026-10-10T06:00:00Z");
const at = (iso: string) => new Date(`${iso}:00+03:00`);

function activity(over: Partial<ReportActivity> = {}): ReportActivity {
  return {
    id: "a1",
    name: "Fee payments",
    purpose: "Collect school fees",
    lawfulBasis: "contract",
    role: "controller",
    provision: "Required to enrol",
    dataSubjects: ["Parents"],
    dataCategories: ["Name", "Phone number"],
    sensitiveCategories: [],
    sensitiveDataGround: null,
    sensitiveDataBasis: "",
    healthDataCondition: null,
    sensitiveDataSafeguards: "",
    indirectCollection: false,
    indirectSources: "",
    indirectCollectionGrounds: [],
    indirectCollectionNotice: "",
    recipients: "",
    crossBorder: false,
    transferCountries: "",
    transferSafeguards: "",
    kenyaDataPurpose: null,
    kenyaHosting: null,
    kenyaDataCentre: "",
    retentionPeriod: "7 years",
    retentionLength: null,
    retentionUnit: null,
    retentionFrom: "",
    securityMeasures: "Access limited to the bursar",
    systems: "",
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
    createdAt: at("2026-01-05T10:00"),
    updatedAt: at("2026-09-01T10:00"),
    ...over,
  };
}

function breach(over: Partial<ReportBreach> = {}): ReportBreach {
  return {
    title: "Lost laptop",
    role: "controller",
    discoveredAt: at("2026-08-01T09:00"),
    risk: "real_risk",
    dataUnintelligible: false,
    listedData: [],
    listedDataNone: false,
    noSubjectNoticeGround: null,
    notifiedAt: at("2026-08-02T09:00"),
    subjectsNotifiedAt: at("2026-08-03T09:00"),
    closedAt: at("2026-08-10T09:00"),
    ...over,
  };
}

function processor(over: Partial<ReportProcessor> = {}): ReportProcessor {
  return {
    id: "p1",
    name: "Payroll Bureau",
    service: "Runs payroll",
    location: "Nairobi",
    outsideKenya: false,
    guarantees: "ODPC processor certificate seen",
    contractSignedOn: "2026-01-15",
    contractReviewOn: "2027-01-15",
    ...over,
  };
}

function training(over: Partial<ReportTraining> = {}): ReportTraining {
  return {
    id: "t1",
    title: "Staff induction",
    heldOn: "2026-03-02",
    audience: "All staff",
    attendeeCount: 12,
    evidence: "Signed register in the HR file",
    refresherOn: "2027-03-02",
    refreshesId: null,
    ...over,
  };
}

function disposal(over: Partial<ReportDisposal> = {}): ReportDisposal {
  return {
    id: "x1",
    activityId: "a1",
    disposedOn: "2026-06-30",
    nextOn: "2027-06-30",
    method: "shredded",
    reason: "retention",
    recordCount: 40,
    evidence: "Destruction certificate in the compliance file",
    ...over,
  };
}

function policy(over: Partial<ReportPolicy> = {}): ReportPolicy {
  return {
    id: "y1",
    title: "Data Protection Policy",
    kind: "data_protection",
    owner: "The Bursar",
    location: "Shared drive, Policies folder",
    approvedOn: "2026-02-01",
    publishedOn: "2026-02-03",
    topics: [],
    reviewOn: "2027-02-01",
    ...over,
  };
}

function consent(over: Partial<ReportConsent> = {}): ReportConsent {
  return {
    id: "c1",
    name: "Newsletter emails",
    activityId: "a2",
    method: "online",
    wording: "I agree to receive the school newsletter by email.",
    evidence: "Sign-up log in the mailing tool",
    withdrawal: "Unsubscribe link in every email",
    parental: false,
    guardianCheck: "",
    conditional: false,
    reviewOn: "2027-06-01",
    ...over,
  };
}
function assessment(over: Partial<ReportAssessment> = {}): ReportAssessment {
  return {
    id: "l1",
    name: "CCTV at the gate",
    activityId: "a4",
    interest: "Keeping pupils, staff and property safe",
    necessity: "Two break-ins went unsolved; lighting and guards leave no evidence",
    impact: "People expect cameras at a school gate",
    safeguards: "No audio, 30-day retention",
    objection: "Tell the school office",
    outcome: "justified",
    decidedBy: "The Principal",
    decidedOn: "2026-03-01",
    reviewOn: "2027-03-01",
    ...over,
  };
}
function transfer(over: Partial<ReportTransfer> = {}): ReportTransfer {
  return {
    id: "t1",
    recipient: "Mailchimp",
    activityId: "a6",
    countries: "United States",
    dataSent: "Names and email addresses",
    onwardTerms: "Clause 9",
    impactAssessedOn: null,
    basis: "safeguards",
    basisDetail: "Data processing addendum with standard contractual clauses",
    subjectConsent: "",
    evidence: "Contracts folder",
    reviewOn: "2027-03-01",
    ...over,
  };
}
const mailing = (over: Partial<ReportActivity> = {}) =>
  activity({ id: "a6", name: "Mailing list", crossBorder: true, transferCountries: "United States", transferSafeguards: "Contract clauses", ...over });
const cctv = (over: Partial<ReportActivity> = {}) => activity({ id: "a4", name: "CCTV", lawfulBasis: "legitimate_interests", ...over });
const newsletter = (over: Partial<ReportActivity> = {}) => activity({ id: "a2", name: "Newsletter", lawfulBasis: "consent", provision: "", ...over });

const noDpo = {
  dpoDesignated: false,
  dpoName: null,
  dpoEmail: null,
  dpoPhone: null,
  dpoJobTitle: null,
  dpoType: null,
  dpoAppointedOn: null,
  dpoNotifiedOn: null,
  dpoDetailsChangedOn: null,
};
const org: ReportInput["org"] = { privacyContact: "The Bursar", privacyEmail: "privacy@sunrise.test", privacyPhone: null, address: "PO Box 1, Nakuru", kind: "private", registrationCheck: null, registrationCheckedOn: null, ...noDpo };

/** An organisation with everything in order. */
function input(over: Partial<ReportInput> = {}): ReportInput {
  return {
    org,
    registrations: [{ role: "controller", certificateNumber: "DC-001", appliedOn: "2025-12-01", issuedOn: "2026-01-10", expiresOn: "2028-01-10" }],
    particularChanges: [],
    activities: [activity()],
    dpias: [],
    dpiaRisks: [],
    breaches: [],
    requests: [],
    complaints: [],
    internalComplaints: [],
    processors: [processor()],
    processorLinks: [{ processorId: "p1", activityId: "a1" }],
    subProcessors: [],
    training: [training()],
    consents: [],
    assessments: [],
    transfers: [],
    sharing: [],
    disposals: [disposal()],
    policies: [policy()],
    now,
    ...over,
  };
}

function section(over: Partial<ReportInput>, key: ReportSectionKey) {
  return buildComplianceReport(input(over)).sections.find((s) => s.key === key)!;
}
const fact = (s: { facts: { label: string; value: string }[] }, label: string) => s.facts.find((f) => f.label === label)?.value;

describe("buildComplianceReport", () => {
  it("finds nothing open when every record is in order", () => {
    const report = buildComplianceReport(input());
    expect(report.openCount).toBe(0);
    expect(report.sections.map((s) => s.key)).toEqual(["registration", "ropa", "notice", "dpo", "consent", "lia", "dpia", "sensitive", "indirect", "children", "kenya", "automated", "ai", "marketing", "breach", "request", "internal", "complaint", "processor", "sharing", "transfer", "disposal", "training", "policy"]);
    expect(report.preparedOn).toBe("2026-10-10");
    expect(report.periodFrom).toBe("2025-10-10");
  });

  it("dates the report in Nairobi, not UTC", () => {
    // 23:30 UTC on the 9th is already the 10th in Nairobi.
    expect(buildComplianceReport(input({ now: new Date("2026-10-09T23:30:00Z") })).preparedOn).toBe("2026-10-10");
  });

  it("counts the open items across sections", () => {
    const report = buildComplianceReport(input({ registrations: [], processors: [processor({ contractSignedOn: null, guarantees: "" })] }));
    expect(report.openCount).toBe(3);
  });
});

describe("registration", () => {
  const reg = { role: "controller", certificateNumber: "DC-001", appliedOn: "2023-12-01", issuedOn: "2024-01-10" };

  const exempt = { ...org, registrationCheck: { staff: "under_10", turnover: "under_5m", role: "controller", purposes: [] }, registrationCheckedOn: "2026-02-01" };

  it("has nothing open for an organisation found exempt", () => {
    const s = section({ registrations: [], org: exempt }, "registration");
    expect(s.open).toEqual([]);
    expect(fact(s, "Whether it has to register")).toMatch(/^Probably exempt, by the check saved on /);
  });

  it("doesn't ask an exempt organisation to apply, but still reports an expired certificate", () => {
    const blank = { role: "processor", certificateNumber: null, appliedOn: null, issuedOn: null, expiresOn: null };
    const s = section({ registrations: [blank, { ...reg, expiresOn: "2026-01-10" }], org: exempt }, "registration");
    expect(s.open).toEqual([expect.stringMatching(/controller certificate expired/)]);
  });

  it("stops relying on an exemption found over a year ago, or once the type changes", () => {
    expect(section({ registrations: [], org: { ...exempt, registrationCheckedOn: "2025-10-09" } }, "registration").open).toEqual([expect.stringContaining("over a year old")]);
    expect(section({ registrations: [], org: { ...exempt, kind: "charity" } }, "registration").open).toEqual([expect.stringContaining("says the ODPC expects one")]);
  });

  it("says a check is out of date even when a certificate is active", () => {
    const stale = section({ org: { ...exempt, registrationCheckedOn: "2025-10-09" } }, "registration");
    expect(stale.open).toEqual([]);
    expect(fact(stale, "Whether it has to register")).toMatch(/^Probably exempt, .* so a new check is needed$/);
    expect(fact(section({ org: exempt }, "registration"), "Whether it has to register")).not.toContain("new check");
  });

  it("says when the check found registration is required", () => {
    const s = section({ registrations: [], org: { ...exempt, registrationCheck: { ...exempt.registrationCheck, staff: "10_50" } } }, "registration");
    expect(s.open).toEqual([expect.stringContaining("says one is required")]);
  });

  it("says when nothing is recorded", () => {
    const s = section({ registrations: [] }, "registration");
    expect(s.open).toEqual(["No ODPC registration is recorded."]);
    expect(s.table).toBeUndefined();
  });

  it("reports an expired certificate with how long ago", () => {
    const s = section({ registrations: [{ ...reg, expiresOn: "2026-09-23" }] }, "registration");
    expect(s.open).toEqual(["The data controller certificate expired on 23 Sept 2026, 17 days ago, and no renewal application is recorded."]);
    expect(s.table!.rows[0]).toEqual(["Data controller", "DC-001", "10 Jan 2024", "23 Sept 2026", "Expired"]);
  });

  it("reports a certificate inside the renewal window", () => {
    const s = section({ registrations: [{ ...reg, expiresOn: "2026-10-30" }] }, "registration");
    expect(s.open).toEqual(["The data controller certificate expires on 30 Oct 2026, in 20 days, and no renewal application is recorded."]);
  });

  it("leaves a renewal that has been applied for out of the open items", () => {
    const s = section({ registrations: [{ ...reg, appliedOn: "2026-09-01", expiresOn: "2026-09-23" }] }, "registration");
    expect(s.open).toEqual([]);
    expect(s.table!.rows[0][4]).toBe("Application pending");
  });

  it("notices a role the RoPA shows but no registration covers", () => {
    const s = section({ activities: [activity(), activity({ id: "a2", name: "Bulk SMS for clients", role: "processor" })] }, "registration");
    expect(s.open).toEqual(["The RoPA records 1 activity carried out as a data processor, but no data processor registration is recorded."]);
  });

  it("lists changes of particulars the ODPC hasn't been told of, and counts late notices", () => {
    const change = (over: Partial<ReportInput["particularChanges"][number]>) => ({
      role: "controller" as const,
      changedOn: "2026-10-01",
      description: "Moved to Lanet.",
      notifiedOn: null,
      ...over,
    });
    const s = section(
      {
        particularChanges: [
          change({ changedOn: "2026-10-05", role: null, description: "New contact email for Wanjiku Kamau" }),
          change({}),
          change({ changedOn: "2026-08-01", notifiedOn: "2026-08-20" }),
          change({ changedOn: "2026-06-01", notifiedOn: "2026-06-10" }),
        ],
      },
      "registration",
    );
    // Named by registration and date: the description may name people.
    expect(s.open).toEqual([
      "The change on 1 Oct 2026 to the particulars of the controller registration must be notified to the ODPC by 15 Oct 2026.",
      "The change on 5 Oct 2026 to the particulars of both registrations must be notified to the ODPC by 19 Oct 2026.",
    ]);
    expect(fact(s, "Changes to registered particulars logged")).toBe("4, 1 notified to the ODPC after the 14 days");

    const overdue = section({ particularChanges: [change({ changedOn: "2026-09-20" })] }, "registration");
    expect(overdue.open).toEqual(["The change on 20 Sept 2026 to the particulars of the controller registration hasn't been notified to the ODPC. It was due by 4 Oct 2026."]);

    // Due on the day of the report: still in time.
    const dueToday = section({ particularChanges: [change({ changedOn: "2026-09-26" })] }, "registration");
    expect(dueToday.open).toEqual(["The change on 26 Sept 2026 to the particulars of the controller registration must be notified to the ODPC by 10 Oct 2026."]);

    // Changes to the same registration on the same day are one item, counted, not identical lines.
    const sameDay = section(
      {
        particularChanges: [
          change({ description: "Moved to Lanet." }),
          change({ description: "New phone number" }),
          change({ role: "processor", description: "New director" }),
          change({ changedOn: "2026-09-20", description: "A" }),
          change({ changedOn: "2026-09-20", description: "B" }),
        ],
      },
      "registration",
    );
    expect(sameDay.open).toEqual([
      "The 2 changes on 20 Sept 2026 to the particulars of the controller registration haven't been notified to the ODPC. They were due by 4 Oct 2026.",
      "The 2 changes on 1 Oct 2026 to the particulars of the controller registration must be notified to the ODPC by 15 Oct 2026.",
      "The change on 1 Oct 2026 to the particulars of the processor registration must be notified to the ODPC by 15 Oct 2026.",
    ]);
  });
});

describe("record of processing", () => {
  it("summarises roles, lawful bases and the riskier kinds of processing", () => {
    const s = section(
      {
        activities: [
          activity(),
          activity({ id: "a2", name: "Health records", lawfulBasis: "consent", sensitiveCategories: ["Health"], involvesChildren: true, updatedAt: at("2026-10-02T08:00") }),
          activity({ id: "a3", name: "Cloud backups", role: "processor", crossBorder: true, transferSafeguards: "Standard clauses" }),
        ],
      },
      "ropa",
    );
    expect(fact(s, "Processing activities recorded")).toBe("3");
    expect(fact(s, "Role")).toBe("2 as controller, 1 as processor");
    expect(fact(s, "Lawful bases relied on")).toBe("Consent of the data subject (1); Performance of a contract with the data subject (2)");
    expect(fact(s, "Involving sensitive personal data")).toBe("1");
    expect(fact(s, "Involving children's data")).toBe("1");
    expect(fact(s, "Transferring data outside Kenya")).toBe("1");
    expect(fact(s, "Last changed")).toBe("2 Oct 2026");
    expect(s.open).toEqual([]);
  });

  it("names the activities with something missing", () => {
    const s = section(
      {
        activities: [
          activity({ role: null }),
          activity({ id: "a2", name: "CCTV", securityMeasures: "" }),
          activity({ id: "a3", name: "Cloud backups", crossBorder: true }),
        ],
      },
      "ropa",
    );
    expect(fact(s, "Role")).toBe("2 as controller, 0 as processor, 1 not yet said");
    expect(s.open).toEqual([
      "Whether the organisation is the controller or a processor isn't recorded for: Fee payments.",
      "No security measures are recorded for: CCTV.",
      "No safeguards are recorded for the transfer outside Kenya in: Cloud backups.",
    ]);
  });

  it("says when the RoPA is empty", () => {
    const s = section({ activities: [], processorLinks: [] }, "ropa");
    expect(s.facts).toEqual([{ label: "Processing activities recorded", value: "0" }]);
    expect(s.open).toEqual(["No processing activities are recorded."]);
  });
});

describe("privacy notice", () => {
  it("covers only what the organisation controls", () => {
    const s = section({ activities: [activity(), activity({ id: "a2", name: "Bulk SMS", role: "processor", dataSubjects: ["Clients' customers"] })] }, "notice");
    expect(fact(s, "Activities the notice describes")).toBe("1");
    expect(fact(s, "Written for")).toBe("Parents");
    expect(fact(s, "Contact for data protection")).toBe("The Bursar, privacy@sunrise.test");
  });

  it("flags missing contact details", () => {
    const s = section({ org: { ...org, privacyContact: null, privacyEmail: null, privacyPhone: null, address: null } }, "notice");
    expect(fact(s, "Contact for data protection")).toBe("Not recorded");
    expect(s.open).toHaveLength(2);
  });
});

describe("data protection officer", () => {
  const dpo = {
    ...org,
    dpoDesignated: true,
    dpoName: "Achieng Otieno",
    dpoEmail: "dpo@sunrise.test",
    dpoPhone: null,
  dpoJobTitle: null,
  dpoType: null,
    dpoAppointedOn: "2026-02-01",
    dpoNotifiedOn: "2026-02-10",
    dpoDetailsChangedOn: "2026-02-01",
  };

  it("has nothing open when the organisation says it has none", () => {
    const s = section({}, "dpo");
    expect(s.open).toEqual([]);
    expect(s.facts).toEqual([{ label: "Data protection officer designated", value: "No" }]);
    expect(s.basis).toBe("Data Protection Act, 2019, s.24");
  });

  it("asks whether there is one until someone says", () => {
    const s = section({ org: { ...org, dpoDesignated: null } }, "dpo");
    expect(fact(s, "Data protection officer designated")).toBe("Not recorded");
    expect(s.open).toEqual(["Whether the organisation has designated a data protection officer isn't recorded."]);
  });

  it("gives the officer's details once they have been sent to the Data Commissioner", () => {
    const s = section({ org: dpo }, "dpo");
    expect(s.open).toEqual([]);
    expect(fact(s, "Data protection officer")).toBe("Achieng Otieno");
    expect(fact(s, "Contact details")).toBe("dpo@sunrise.test");
    expect(fact(s, "Details sent to the Data Commissioner")).toBe("10 Feb 2026");
  });

  it("flags an officer with no name, no contact, and details never sent", () => {
    const s = section({ org: { ...dpo, dpoName: null, dpoEmail: null, dpoNotifiedOn: null } }, "dpo");
    expect(fact(s, "Contact details")).toBe("Not recorded");
    expect(s.open).toEqual([
      "A data protection officer is designated, but who it is isn't recorded.",
      "No email address or phone number is recorded for the data protection officer, so there are no contact details to publish.",
      "The data protection officer's contact details aren't recorded as sent to the Data Commissioner.",
    ]);
  });

  it("flags details that changed after they were sent", () => {
    const s = section({ org: { ...dpo, dpoDetailsChangedOn: "2026-05-01" } }, "dpo");
    expect(s.open).toEqual([
      "The data protection officer's details changed on 1 May 2026, after they were last sent to the Data Commissioner on 10 Feb 2026.",
    ]);
  });
});

describe("impact assessments", () => {
  const cctv = activity({ id: "a2", name: "CCTV", systematicMonitoring: true });
  const dpia = { id: "d1", title: "CCTV DPIA", activityId: "a2", approvedOn: "2026-03-01", reviewedOn: null, reviewOn: "2027-03-01", odpcConsultedOn: null, odpcRepliedOn: null, newRiskFactors: [] as string[] };

  it("flags a screened activity with no assessment", () => {
    const s = section({ activities: [activity(), cctv] }, "dpia");
    expect(fact(s, "Activities flagged by screening")).toBe("1");
    expect(fact(s, "Of those, with an approved assessment")).toBe("0");
    expect(s.open).toEqual(["Screening flags these activities as likely to be high risk, and no impact assessment has been started: CCTV."]);
  });

  it("lists an approved assessment with its highest remaining risk", () => {
    const s = section(
      {
        activities: [activity(), cctv],
        dpias: [dpia],
        dpiaRisks: [
          { dpiaId: "d1", residualLikelihood: "remote", residualSeverity: "minimal" },
          { dpiaId: "d1", residualLikelihood: "possible", residualSeverity: "significant" },
        ],
      },
      "dpia",
    );
    expect(fact(s, "Of those, with an approved assessment")).toBe("1");
    expect(s.table!.rows).toEqual([["CCTV DPIA", "CCTV", "Approved", "1 Mar 2026", "—", "1 Mar 2027", "Medium", "—"]]);
    expect(s.open).toEqual([]);
  });

  it("reports drafts and reviews that have come due", () => {
    const s = section(
      {
        activities: [activity(), cctv],
        dpias: [
          { ...dpia, reviewOn: "2026-10-01" },
          { id: "d2", title: "Biometric attendance", activityId: null, approvedOn: null, reviewedOn: null, reviewOn: null, odpcConsultedOn: null, odpcRepliedOn: null, newRiskFactors: [] },
        ],
      },
      "dpia",
    );
    expect(s.open).toEqual(["Not yet approved: Biometric attendance.", "CCTV DPIA was due for review on 1 Oct 2026."]);
    expect(s.table!.rows[1].slice(0, 3)).toEqual(["Biometric attendance", "Planned processing", "Draft"]);
  });

  it("reports an approved assessment whose activity has new risk factors", () => {
    const s = section({ activities: [activity(), cctv], dpias: [{ ...dpia, newRiskFactors: ["Children's data"] }] }, "dpia");
    expect(s.open).toEqual(["CCTV DPIA was approved, but nobody has confirmed it covers its activity's new risk factors: Children's data."]);
    expect(s.table!.rows[0][2]).toBe("Review due");
  });

  it("says where an assessment sent to the ODPC stands", () => {
    const sent = (d: object) => section({ activities: [cctv], dpias: [{ ...dpia, ...d }] }, "dpia").table!.rows[0][7];
    expect(sent({ odpcConsultedOn: "2026-02-01" })).toBe("Sent 1 Feb 2026. No ODPC reply recorded in the 60 days to 2 Apr 2026");
    expect(sent({ odpcConsultedOn: "2026-02-01", odpcRepliedOn: "2026-02-20" })).toBe("Sent 1 Feb 2026. ODPC replied on 20 Feb 2026");
  });

  it("doesn't count a draft as covering its flagged activity", () => {
    const s = section({ activities: [cctv], dpias: [{ ...dpia, approvedOn: null, reviewOn: null }], processorLinks: [] }, "dpia");
    expect(fact(s, "Of those, with an approved assessment")).toBe("0");
  });
});

describe("breaches", () => {
  it("counts notifications made in and out of time over the period", () => {
    const s = section(
      {
        breaches: [
          breach(),
          breach({ title: "Misdirected email", notifiedAt: at("2026-08-05T09:00") }),
          breach({ title: "Paper file left out", risk: "unlikely", notifiedAt: null, subjectsNotifiedAt: null }),
          breach({ title: "Old incident", discoveredAt: at("2025-06-01T09:00"), notifiedAt: at("2025-06-02T09:00") }),
        ],
      },
      "breach",
    );
    expect(fact(s, "Breaches logged in the period")).toBe("3");
    expect(fact(s, "Needing notification")).toBe("2");
    expect(fact(s, "Notified within the deadline")).toBe("1");
    expect(fact(s, "Notified after the deadline")).toBe("1");
    expect(fact(s, "Not yet notified")).toBe("0");
    expect(s.table!.rows.map((r) => r[1])).not.toContain("Old incident");
    expect(s.table!.rows.find((r) => r[1] === "Lost laptop")![2]).toBe("2 Aug 2026, 09:00 (on time)");
    expect(s.table!.rows.find((r) => r[1] === "Misdirected email")![2]).toBe("5 Aug 2026, 09:00 (after the deadline)");
    expect(s.table!.rows.find((r) => r[1] === "Paper file left out")![2]).toBe("Not required: harm assessed as unlikely");
    expect(s.open).toEqual([]);
  });

  it("reports a breach whose deadline is still running", () => {
    const s = section({ breaches: [breach({ discoveredAt: at("2026-10-09T09:00"), notifiedAt: null, subjectsNotifiedAt: null, closedAt: null })] }, "breach");
    expect(s.table!.rows[0][2]).toBe("Due by 12 Oct 2026, 09:00");
    expect(s.open).toEqual(["Lost laptop: still to do: notify the ODPC; tell the people affected."]);
  });

  it("says when the deadline has passed, even for a breach from before the period", () => {
    const s = section(
      { breaches: [breach({ discoveredAt: at("2025-06-01T09:00"), risk: "unassessed", notifiedAt: null, subjectsNotifiedAt: null, closedAt: null })] },
      "breach",
    );
    expect(fact(s, "Breaches logged in the period")).toBe("0");
    expect(s.table!.rows[0][2]).toBe("Overdue since 4 Jun 2025, 09:00");
    expect(s.open[0]).toMatch(/The notification deadline has passed\.$/);
  });

  it("flags harm ruled out against, or without checking, the listed data", () => {
    const ruledOut = { risk: "unlikely", notifiedAt: null, subjectsNotifiedAt: null };
    const text = (over: Partial<ReportBreach>) => JSON.stringify(section({ breaches: [breach({ ...ruledOut, ...over })] }, "breach"));
    expect(text({ closedAt: null })).toContain("check whether the breach exposed data");
    expect(text({ closedAt: null, listedDataNone: true })).not.toContain("check whether the breach exposed data");
    expect(text({})).not.toContain("check whether the breach exposed data");
    expect(text({ listedData: ["login"] })).toContain("although it exposed data listed");
  });

  it("shows a breach closed without ever being notified", () => {
    const s = section({ breaches: [breach({ notifiedAt: null })] }, "breach");
    expect(s.table!.rows[0][2]).toBe("Closed without a notification on record");
    expect(fact(s, "Not yet notified")).toBe("1");
    expect(s.open).toEqual(["Lost laptop: closed, but still to do: notify the ODPC. The notification deadline has passed."]);
  });

  it("keeps an old breach on the report when it was closed with a duty unmet", () => {
    const old = { discoveredAt: at("2025-06-01T09:00"), notifiedAt: at("2025-06-02T09:00"), closedAt: at("2025-06-10T09:00") };
    const untold = section({ breaches: [breach({ ...old, subjectsNotifiedAt: null })] }, "breach");
    expect(untold.table!.rows).toHaveLength(1);
    expect(untold.open).toEqual(["Lost laptop: closed, but still to do: tell the people affected."]);

    const done = section({ breaches: [breach({ ...old, subjectsNotifiedAt: at("2025-06-03T09:00") })] }, "breach");
    expect(done.table).toBeUndefined();
    expect(done.open).toEqual([]);
  });
});

describe("sensitive personal data", () => {
  const clinic = activity({
    name: "Staff sick leave",
    sensitiveCategories: ["Health status"],
    sensitiveDataGround: "obligations",
    sensitiveDataBasis: "Employment Act, s.30: sick leave on a medical certificate",
    healthDataCondition: "confidentiality",
    sensitiveDataSafeguards: "Certificates kept in a locked HR file only HR can open",
  });

  it("has nothing to report when no activity involves sensitive data", () => {
    const s = section({}, "sensitive");
    expect(fact(s, "Activities involving sensitive personal data")).toBe("0");
    expect(s.table).toBeUndefined();
    expect(s.open).toEqual([]);
  });

  it("lists what each activity has recorded", () => {
    const s = section({ activities: [activity(), clinic] }, "sensitive");
    expect(fact(s, "Activities involving sensitive personal data")).toBe("1");
    expect(fact(s, "Of those, involving health data")).toBe("1");
    expect(fact(s, "Of those, fully recorded")).toBe("1");
    expect(s.table!.rows).toEqual([
      [
        "Staff sick leave",
        "Health status",
        "Needed to carry out your obligations, or exercise your or the person's specific rights",
        "Yes",
        "By someone who owes a duty of confidentiality under a law",
        "Yes",
      ],
    ]);
    expect(s.open).toEqual([]);
  });

  it("reports what a record leaves out", () => {
    const s = section({ activities: [{ ...clinic, sensitiveDataGround: null, healthDataCondition: null, sensitiveDataSafeguards: "" }] }, "sensitive");
    expect(fact(s, "Of those, fully recorded")).toBe("0");
    expect(s.table!.rows[0]).toEqual(["Staff sick leave", "Health status", "Not recorded", "Yes", "Not recorded", "No"]);
    expect(s.open).toEqual([
      "Staff sick leave involves sensitive personal data, and the record doesn't say what s.45 ground allows it, which s.46 condition the health data is handled under and how it's protected or kept apart.",
    ]);
  });

  it("leaves the ground to the controller when the organisation is a processor", () => {
    const s = section(
      { activities: [activity({ name: "Payroll for clients", role: "processor", sensitiveCategories: ["Marital status"], sensitiveDataSafeguards: "Encrypted at rest" })] },
      "sensitive",
    );
    expect(s.table!.rows[0]).toEqual(["Payroll for clients", "Marital status", "For the controller to say", "No", "No health data", "Yes"]);
    expect(s.open).toEqual([]);
  });
});

describe("data collected from others", () => {
  const references = activity({
    name: "Recruitment",
    indirectCollection: true,
    indirectSources: "References from former employers the applicant names",
    indirectCollectionGrounds: ["no_prejudice", "consent"],
    indirectCollectionNotice: "The application form says we'll ask",
  });

  it("has nothing to report when all data comes from the person", () => {
    const s = section({}, "indirect");
    expect(fact(s, "Activities collecting data from someone other than the person")).toBe("0");
    expect(s.table).toBeUndefined();
    expect(s.open).toEqual([]);
  });

  it("lists where the data comes from, what allows it and how people are told", () => {
    const s = section({ activities: [references] }, "indirect");
    expect(s.href).toBe("/ropa?filter=indirect");
    expect(fact(s, "Of those, fully recorded")).toBe("1");
    expect(s.table!.rows[0]).toEqual([
      "Recruitment",
      "References from former employers the applicant names",
      "The person consented to it being collected from another source; Collecting it from another source doesn't prejudice the person's interests",
      "The application form says we'll ask",
    ]);
    expect(s.open).toEqual([]);
  });

  it("reports what a record leaves out", () => {
    const s = section({ activities: [{ ...references, indirectSources: "", indirectCollectionGrounds: [], indirectCollectionNotice: " " }] }, "indirect");
    expect(fact(s, "Of those, fully recorded")).toBe("0");
    expect(s.table!.rows[0]).toEqual(["Recruitment", "Not recorded", "Not recorded", "Not recorded"]);
    expect(s.open).toEqual([
      "Recruitment collects data from someone other than the person it's about, and the record doesn't say where it comes from, what s.28(2) ground allows it and how people are told within 14 days.",
    ]);
  });

  it("leaves the ground to the controller when the organisation is a processor", () => {
    const s = section({ activities: [{ ...references, role: "processor", indirectCollectionGrounds: [] }] }, "indirect");
    expect(s.table!.rows[0][2]).toBe("For the controller to say");
    expect(s.open).toEqual([]);
  });
});

describe("children's data", () => {
  const pupils = activity({
    name: "Pupil records",
    involvesChildren: true,
    childAgeCheck: "Date of birth checked against the birth certificate",
    parentalConsent: "A parent signs the admission form",
    childSafeguards: "Only the class teacher and the office open the file",
  });

  it("has nothing to report when no activity involves children", () => {
    const s = section({}, "children");
    expect(fact(s, "Activities involving children's data")).toBe("0");
    expect(s.table).toBeUndefined();
    expect(s.open).toEqual([]);
  });

  it("lists how age is checked, how a parent consents and how children are protected", () => {
    const s = section({ activities: [pupils] }, "children");
    expect(s.href).toBe("/ropa?filter=children");
    expect(s.basis).toContain("s.33");
    expect(fact(s, "Of those, fully recorded")).toBe("1");
    expect(s.table!.rows[0]).toEqual([
      "Pupil records",
      "Date of birth checked against the birth certificate",
      "A parent signs the admission form",
      "Only the class teacher and the office open the file",
    ]);
    expect(s.open).toEqual([]);
  });

  it("reports what a record leaves out", () => {
    const s = section({ activities: [{ ...pupils, childAgeCheck: "", parentalConsent: " ", childSafeguards: "" }] }, "children");
    expect(fact(s, "Of those, fully recorded")).toBe("0");
    expect(s.table!.rows[0]).toEqual(["Pupil records", "Not recorded", "Not recorded", "Not recorded"]);
    expect(s.open).toEqual([
      "Pupil records involves children's data, and the record doesn't say how a child's data is told apart (s.33(2)), how a parent or guardian consents (s.33(1)(a)) and how the processing protects the child (s.33(1)(b)).",
    ]);
  });

  it("doesn't ask for a parent's consent under s.33(4) or from a processor", () => {
    const counselling = section({ activities: [{ ...pupils, parentalConsent: "", childCounselling: true }] }, "children");
    expect(counselling.table!.rows[0][2]).toBe("Not needed: counselling or child protection services only (s.33(4))");
    expect(counselling.open).toEqual([]);
    const processor = section({ activities: [{ ...pupils, parentalConsent: "", role: "processor" }] }, "children");
    expect(processor.table!.rows[0][2]).toBe("For the controller to get");
    expect(processor.open).toEqual([]);
  });
});

describe("data kept in Kenya", () => {
  const pupils = activity({
    id: "a1",
    name: "Pupil records",
    kenyaDataPurpose: "basic_education",
    kenyaHosting: "in_kenya",
    kenyaDataCentre: "School management system hosted in Nairobi",
  });

  it("has nothing to report when reg. 26 covers no activity", () => {
    const s = section({}, "kenya");
    expect(fact(s, "Activities whose data has to be kept in Kenya")).toBe("0");
    expect(s.table).toBeUndefined();
    expect(s.open).toEqual([]);
  });

  it("lists the purpose, how the data is kept in Kenya and where", () => {
    const s = section({ activities: [pupils] }, "kenya");
    expect(s.href).toBe("/ropa?filter=kenya");
    expect(s.basis).toContain("reg. 26");
    expect(fact(s, "Of those, fully recorded")).toBe("1");
    expect(s.table!.rows[0]).toEqual([
      "Pupil records",
      "Early childhood or basic education (Basic Education Act, 2013)",
      "Processed through a server and data centre in Kenya",
      "School management system hosted in Nairobi",
    ]);
    expect(s.open).toEqual([]);
  });

  it("reports what a record leaves out", () => {
    const s = section({ activities: [{ ...pupils, kenyaHosting: null, kenyaDataCentre: "" }] }, "kenya");
    expect(s.table!.rows[0].slice(2)).toEqual(["Not recorded", "Not recorded"]);
    expect(s.open).toEqual([
      "Pupil records has to be kept in Kenya (reg. 26(2)(e): Early childhood or basic education (Basic Education Act, 2013)), and the record doesn't say how (reg. 26(1)) and which data centre in Kenya holds it.",
    ]);
  });

  it("reports a processor abroad on data recorded as processed only in Kenya, but not alongside a serving copy", () => {
    const sms = processor({ id: "p2", name: "Bulk SMS", outsideKenya: true });
    const links = [{ processorId: "p2", activityId: "a1" }];
    const inKenya = section({ activities: [pupils], processors: [sms], processorLinks: links }, "kenya");
    expect(inKenya.open).toEqual([
      "Pupil records has to be kept in Kenya (reg. 26(2)(e): Early childhood or basic education (Basic Education Act, 2013)), and it's recorded as processed only in Kenya, but Bulk SMS holds the data outside Kenya.",
    ]);
    const copy = section({ activities: [{ ...pupils, kenyaHosting: "serving_copy" }], processors: [sms], processorLinks: links }, "kenya");
    expect(copy.open).toEqual([]);
  });
});

describe("automated decisions", () => {
  const scoring = activity({
    id: "a2",
    name: "Loan scoring",
    automatedDecisions: true,
    automatedDecisionGround: "contract",
    automatedDecisionLogic: "A model scores repayment history",
    automatedDecisionReview: "Reply to the SMS",
    automatedDecisionChecks: "Quarterly bias review",
  });

  it("has nothing to report when no activity takes them", () => {
    const s = section({}, "automated");
    expect(fact(s, "Activities taking decisions by automated means alone")).toBe("0");
    expect(s.table).toBeUndefined();
    expect(s.open).toEqual([]);
  });

  it("lists what each activity has recorded", () => {
    const s = section({ activities: [activity(), scoring] }, "automated");
    expect(fact(s, "Activities taking decisions by automated means alone")).toBe("1");
    expect(fact(s, "Of those, fully recorded")).toBe("1");
    expect(s.table!.rows).toEqual([["Loan scoring", "Necessary to enter into or carry out a contract with the person", "Yes", "Yes", "Yes"]]);
    expect(s.open).toEqual([]);
  });

  it("reports what a record leaves out", () => {
    const s = section({ activities: [{ ...scoring, automatedDecisionGround: null, automatedDecisionChecks: "" }] }, "automated");
    expect(fact(s, "Of those, fully recorded")).toBe("0");
    expect(s.table!.rows[0]).toEqual(["Loan scoring", "Not recorded", "Yes", "Yes", "No"]);
    expect(s.open).toEqual([
      "Loan scoring takes decisions by automated means alone, and the record doesn't say what s.35(2) ground allows them and how errors and bias are checked for.",
    ]);
  });

  it("is flagged for an impact assessment on its own", () => {
    const s = section({ activities: [scoring] }, "dpia");
    expect(fact(s, "Activities flagged by screening")).toBe("1");
  });
});

describe("artificial intelligence", () => {
  const ranking = activity({
    id: "a2",
    name: "Admissions",
    usesAi: true,
    aiSystem: "Ranking model by Acme",
    aiRisk: "high",
    aiNotice: "We use AI to rank applications",
    aiTrainingData: "Past applications, with consent",
    aiReviewer: "Deputy principal",
    aiAssessedOn: "2026-10-10",
  });

  it("has nothing to report when no activity uses it", () => {
    const s = section({}, "ai");
    expect(fact(s, "Activities that use AI")).toBe("0");
    expect(s.table).toBeUndefined();
    expect(s.open).toEqual([]);
  });

  it("lists the AI in use, and flags a high-risk use for an impact assessment", () => {
    const s = section({ activities: [activity(), ranking] }, "ai");
    expect(fact(s, "Of those, high risk")).toBe("1");
    expect(fact(s, "Of those using AI, fully recorded")).toBe("1");
    expect(s.table!.rows[0].slice(0, 5)).toEqual(["Admissions", "Ranking model by Acme", "High risk", "Past applications, with consent", "Deputy principal"]);
    expect(s.open).toEqual([]);
    expect(fact(section({ activities: [ranking] }, "dpia"), "Activities flagged by screening")).toBe("1");
  });

  it("reports what a record leaves out", () => {
    const s = section({ activities: [{ ...ranking, aiTrainingData: "", aiReviewer: "" }] }, "ai");
    expect(fact(s, "Of those using AI, fully recorded")).toBe("0");
    expect(s.open).toEqual(["Admissions uses AI, and the record doesn't say where the training data came from and who checks the results."]);
  });
});

describe("direct marketing", () => {
  const offers = activity({
    id: "a2",
    name: "Customer offers",
    directMarketing: true,
    marketingGround: "consent",
    marketingChannels: "Offers by SMS",
    marketingOptOut: "Reply STOP",
    marketingOptOutRecords: "Unsubscribe list in the CRM",
  });

  it("has nothing to report when no activity markets", () => {
    const s = section({}, "marketing");
    expect(fact(s, "Activities using personal data for direct marketing")).toBe("0");
    expect(s.table).toBeUndefined();
    expect(s.open).toEqual([]);
  });

  it("lists what each activity has recorded", () => {
    const s = section({ activities: [activity(), offers] }, "marketing");
    expect(fact(s, "Activities using personal data for direct marketing")).toBe("1");
    expect(fact(s, "Of those, fully recorded")).toBe("1");
    expect(s.table!.rows).toEqual([["Customer offers", "The person's express consent", "Yes", "Yes", "Yes"]]);
  });

  it("reports what a record leaves out, and sensitive data used for marketing", () => {
    const s = section({ activities: [{ ...offers, marketingGround: null, marketingOptOutRecords: "", sensitiveCategories: ["Health data"] }] }, "marketing");
    expect(fact(s, "Of those, fully recorded")).toBe("0");
    expect(s.table!.rows[0]).toEqual(["Customer offers", "Not recorded", "Yes", "Yes", "No"]);
    expect(s.open).toEqual([
      "Customer offers is used for direct marketing, and the record doesn't say what s.37(1) ground allows it and where opt-outs are kept or how they're honoured. Customer offers is used for direct marketing and involves sensitive personal data, which reg. 15(1) doesn't allow to be used for it.",
    ]);
  });

  it("expects a consent record for marketing on consent, and accepts one", () => {
    expect(section({ activities: [offers], consents: [] }, "consent").open).toEqual(["No consent record covers: Customer offers."]);
    expect(section({ activities: [offers], consents: [consent()] }, "consent").open).toEqual([]);
  });
});

describe("data subject requests", () => {
  const request = { kind: "access", receivedOn: "2026-09-01", outcome: "completed", respondedOn: "2026-09-05", thirdParties: null, liftToldOn: null, liftedOn: null, representative: "", representativeAuthority: "" };

  it("counts by type without naming anyone", () => {
    const s = section(
      {
        requests: [
          request,
          { ...request, respondedOn: "2026-09-20" },
          { ...request, kind: "erasure", receivedOn: "2026-09-10", outcome: "declined", respondedOn: "2026-09-15" },
          { ...request, receivedOn: "2026-10-08", outcome: null, respondedOn: null },
          { ...request, receivedOn: "2025-01-05", respondedOn: "2025-01-06" },
        ],
      },
      "request",
    );
    expect(fact(s, "Requests received in the period")).toBe("4");
    expect(fact(s, "Answered within the time allowed")).toBe("2");
    expect(fact(s, "Answered late")).toBe("1");
    expect(fact(s, "Declined, with reasons")).toBe("1");
    expect(fact(s, "Awaiting a response")).toBe("1");
    expect(s.table!.rows).toEqual([
      ["Access to their data", "7 days", "3", "1", "1", "1"],
      ["Delete their data", "14 days", "1", "1", "0", "0"],
    ]);
    expect(s.open).toEqual([]);
  });

  it("reports a request past its deadline", () => {
    const s = section({ requests: [{ ...request, receivedOn: "2026-10-01", outcome: null, respondedOn: null }] }, "request");
    expect(s.open).toEqual(["Access request received 1 Oct 2026: not answered, 2 days overdue (7 days allowed)."]);
  });

  it("keeps requests with no set time apart, and reports a representative nothing vouches for", () => {
    const s = section(
      {
        requests: [
          { ...request, kind: "automated", respondedOn: "2026-10-20" },
          { ...request, kind: "access", representative: "Mother", representativeAuthority: "Birth certificate" },
          { ...request, kind: "access", representative: "Advocate" },
        ],
      },
      "request",
    );
    expect(fact(s, "Answered within the time allowed")).toBe("2");
    expect(fact(s, "Answered, with no set time")).toBe("1");
    expect(s.table!.rows).toContainEqual(["Reconsider an automated decision", "No set time", "1", "1 answered", "–", "0"]);
    expect(s.open).toEqual([
      "Access request received 1 Sept 2026: made on someone's behalf, but nothing says what shows they may act for them (s.27 of the Data Protection Act).",
    ]);
  });

  it("counts restrictions in force and reports one lifted without telling the person", () => {
    const told = { ...request, thirdParties: "not_shared" };
    const s = section(
      {
        requests: [
          { ...told, kind: "restriction" },
          { ...told, kind: "erasure", outcome: "restricted", receivedOn: "2025-01-05", respondedOn: "2025-01-06" },
          { ...told, kind: "erasure", outcome: "restricted", liftedOn: "2026-10-01", liftToldOn: "2026-09-30" },
          { ...told, kind: "restriction", liftedOn: "2026-10-01" },
          { ...told, kind: "restriction", liftedOn: "2026-10-01", liftToldOn: "2026-10-02" },
        ],
      },
      "request",
    );
    expect(fact(s, "Restrictions in force, whenever asked for")).toBe("2");
    expect(fact(s, "Restricted instead of corrected or erased")).toBe("1");
    expect(fact(s, "Restrictions lifted before the person was told")).toBe("1");
    expect(s.open).toEqual([
      "Restriction request received 1 Sept 2026: the restriction was lifted on 1 Oct 2026, but nothing says the person was told first (s.34(2)(b) of the Data Protection Act).",
    ]);
  });

  it("reports one that was done with nothing about third parties, however old", () => {
    const erasure = { ...request, kind: "erasure", receivedOn: "2025-01-05", respondedOn: "2025-01-06" };
    const s = section({ requests: [erasure, { ...erasure, thirdParties: "told" }, { ...erasure, kind: "restriction" }] }, "request");
    expect(s.open).toEqual([
      "Erasure request received 5 Jan 2025: done, but nothing says whether third parties the data was shared with were told (s.40(2) of the Data Protection Act).",
      "Restriction request received 5 Jan 2025: done, but nothing says whether third parties the data was shared with were told (reg. 7(3)(c) of the Data Protection (General) Regulations).",
    ]);
  });
});

describe("internal complaints", () => {
  const made = (over: object = {}) => ({
    receivedOn: "2026-08-01", kind: "disclosure", activityId: null, replyBy: null, repliedOn: "2026-08-05", handledBy: "DPO",
    onBehalf: false, authorityProof: "", actionTaken: "Took the list down", toldOfOdpc: true, ...over,
  });

  it("counts the period's complaints and keeps older ones until they're answered", () => {
    const s = section(
      {
        internalComplaints: [
          made(),
          made({ receivedOn: "2026-09-01", toldOfOdpc: false }),
          made({ receivedOn: "2026-10-01", kind: "marketing", repliedOn: null }),
          made({ receivedOn: "2025-08-01", repliedOn: null, replyBy: "2025-08-20" }),
          made({ receivedOn: "2025-07-01", repliedOn: "2025-07-02" }),
        ],
      },
      "internal",
    );
    expect(fact(s, "Complaints made to the organisation in the period")).toBe("3");
    expect(fact(s, "Of those, replied to")).toBe("2");
    expect(fact(s, "Waiting for a reply")).toBe("2");
    expect(s.table?.rows).toEqual([
      ["1 Aug 2026", "Shared or exposed", "—", "5 Aug 2026", "Replied"],
      ["1 Sept 2026", "Shared or exposed", "—", "5 Aug 2026", "Replied"],
      ["1 Oct 2026", "Unwanted marketing", "—", "—", "Waiting for a reply"],
      ["1 Aug 2025", "Shared or exposed", "—", "—", "Reply overdue"],
    ]);
    expect(s.open).toEqual([
      "The date set for a reply has passed for complaints received on: 1 Aug 2025.",
      "No reply is recorded yet for complaints received on: 1 Oct 2026.",
      "Who dealt with it, what was done, a check that someone could act for another person, or telling them about the Data Commissioner isn't recorded for complaints received on: 1 Sept 2026.",
    ]);
  });
});

describe("ODPC complaints", () => {
  const complaint = { kind: "complaint", reference: "ODPC/1 (77)", receivedOn: "2026-08-01", dueOn: "2026-08-22", respondedOn: "2026-08-20", closedOn: null };

  it("counts what was received and how it was answered", () => {
    const s = section(
      {
        complaints: [
          complaint,
          { ...complaint, reference: "", respondedOn: "2026-08-25", closedOn: "2026-09-30" },
          { kind: "enforcement_notice", reference: "", receivedOn: "2026-10-01", dueOn: "2026-10-30", respondedOn: null, closedOn: null },
          // Older than the period: listed only while the ODPC hasn't closed it.
          { ...complaint, receivedOn: "2025-08-01", dueOn: "2025-08-22", respondedOn: "2025-08-10" },
          { ...complaint, receivedOn: "2025-07-01", dueOn: "2025-07-22", respondedOn: "2025-07-10", closedOn: "2025-09-01" },
        ],
      },
      "complaint",
    );
    expect(fact(s, "Received from the ODPC in the period")).toBe("3");
    expect(fact(s, "Responded to by the deadline")).toBe("1");
    expect(fact(s, "Responded to late")).toBe("1");
    expect(fact(s, "Awaiting your response")).toBe("1");
    expect(fact(s, "Awaiting the ODPC's decision")).toBe("2");
    expect(s.table!.rows).toEqual([
      ["1 Aug 2026", "Notification of a complaint", "ODPC/1 (77)", "22 Aug 2026", "20 Aug 2026", "Awaiting the ODPC"],
      ["1 Aug 2026", "Notification of a complaint", "—", "22 Aug 2026", "25 Aug 2026 (late)", "Closed"],
      ["1 Oct 2026", "Enforcement notice", "—", "30 Oct 2026", "—", "Response due"],
      ["1 Aug 2025", "Notification of a complaint", "ODPC/1 (77)", "22 Aug 2025", "10 Aug 2025", "Awaiting the ODPC"],
    ]);
    expect(s.open).toEqual([]);
  });

  it("reports one past its deadline, by reference and never by complainant", () => {
    const s = section(
      {
        complaints: [
          { ...complaint, receivedOn: "2026-09-16", dueOn: "2026-10-07", respondedOn: null },
          { kind: "enforcement_notice", reference: "", receivedOn: "2026-09-01", dueOn: "2026-10-09", respondedOn: null, closedOn: null },
        ],
      },
      "complaint",
    );
    expect(s.open).toEqual([
      "Complaint received 16 Sept 2026 (ref. ODPC/1 (77)): not responded to, 3 days overdue.",
      "Enforcement notice received 1 Sept 2026: not complied with, 1 day overdue.",
    ]);
  });

  it("has no table when the ODPC has sent nothing", () => {
    const s = section({}, "complaint");
    expect(fact(s, "Received from the ODPC in the period")).toBe("0");
    expect(s.table).toBeUndefined();
  });
});

describe("consent", () => {
  it("has nothing to say when nothing relies on consent", () => {
    const s = section({}, "consent");
    expect(fact(s, "Activities relying on consent")).toBe("0");
    expect(s.table).toBeUndefined();
    expect(s.open).toEqual([]);
  });

  it("reports an activity relying on consent with no record, but not one processed for someone else", () => {
    const s = section({ activities: [activity(), newsletter(), newsletter({ id: "a3", name: "Client campaigns", role: "processor" })] }, "consent");
    expect(fact(s, "Activities relying on consent")).toBe("1");
    expect(fact(s, "Of those, with a consent record")).toBe("0");
    expect(s.open).toEqual(["No consent record covers: Newsletter."]);
  });

  it("is satisfied by a complete record", () => {
    const s = section({ activities: [activity(), newsletter()], consents: [consent()] }, "consent");
    expect(fact(s, "Of those, with a consent record")).toBe("1");
    expect(s.open).toEqual([]);
    expect(s.table!.rows).toEqual([["Newsletter emails", "Newsletter", "Online form or tick-box", "Sign-up log in the mailing tool", "1 Jun 2027", "In place"]]);
  });

  it("reports what a record can't prove, and reviews that have come due", () => {
    const s = section(
      {
        activities: [activity(), newsletter()],
        consents: [consent({ wording: "", evidence: "", withdrawal: "" }), consent({ id: "c2", name: "Event photos", reviewOn: "2026-10-01" })],
      },
      "consent",
    );
    expect(s.open).toEqual([
      "The wording people agree to isn't recorded for: Newsletter emails.",
      "Where the proof of consent is kept isn't recorded for: Newsletter emails.",
      "How people withdraw isn't recorded for: Newsletter emails.",
      "Event photos was due for review on 1 Oct 2026.",
    ]);
    expect(s.table!.rows.map((r) => r[5])).toEqual(["Proof incomplete", "Review due"]);
  });

  it("checks children's consent, the lawful basis and whether the consent is free", () => {
    const s = section(
      {
        activities: [activity(), newsletter({ involvesChildren: true })],
        consents: [
          consent(),
          consent({ id: "c2", name: "Trip photos", parental: true }),
          consent({ id: "c3", name: "Fee reminders", activityId: "a1", conditional: true }),
          consent({ id: "c4", name: "Old form", activityId: null }),
        ],
      },
      "consent",
    );
    expect(fact(s, "Given by a parent or guardian")).toBe("1");
    expect(s.open).toEqual([
      "Not linked to a processing activity: Old form.",
      "Newsletter involves children's data, but Newsletter emails doesn't record a parent's or guardian's consent.",
      "Fee reminders is recorded for Fee payments, whose lawful basis in the RoPA isn't consent and which doesn't market to people on their consent.",
      "How the parent or guardian is verified isn't recorded for: Trip photos.",
      "A service is refused to people who don't agree, so the consent may not be freely given (s.32(4)), for: Fee reminders.",
    ]);
  });
});

describe("legitimate interests", () => {
  it("has nothing to say when nothing relies on legitimate interests", () => {
    const s = section({}, "lia");
    expect(fact(s, "Activities relying on legitimate interests")).toBe("0");
    expect(s.table).toBeUndefined();
    expect(s.open).toEqual([]);
  });

  it("reports an activity relying on legitimate interests with no assessment, but not one processed for someone else", () => {
    const s = section({ activities: [activity(), cctv(), cctv({ id: "a5", name: "Client fraud checks", role: "processor" })] }, "lia");
    expect(fact(s, "Activities relying on legitimate interests")).toBe("1");
    expect(fact(s, "Of those, with an assessment")).toBe("0");
    expect(s.open).toEqual(["No legitimate interest assessment covers: CCTV."]);
  });

  it("is satisfied by a finished assessment", () => {
    const s = section({ activities: [activity(), cctv()], assessments: [assessment()] }, "lia");
    expect(fact(s, "Of those, with an assessment")).toBe("1");
    expect(s.open).toEqual([]);
    expect(s.table!.rows).toEqual([
      ["CCTV at the gate", "CCTV", "The interest justifies the processing", "The Principal", "1 Mar 2026", "1 Mar 2027", "In place"],
    ]);
  });

  it("reports what is unfinished, unsigned or due for review", () => {
    const s = section(
      {
        activities: [activity(), cctv()],
        assessments: [
          assessment({ necessity: "", outcome: "pending", decidedBy: "", decidedOn: null, objection: "" }),
          assessment({ id: "l2", name: "Visitor log", reviewOn: "2026-10-01", decidedBy: "" }),
        ],
      },
      "lia",
    );
    expect(s.open).toEqual([
      "Not finished, so they don't yet show the interest justifies the processing: CCTV at the gate.",
      "Visitor log was due for review on 1 Oct 2026.",
      "Who made the decision, or when, isn't recorded for: Visitor log.",
      "How people object (s.36) isn't recorded for: CCTV at the gate.",
    ]);
    expect(s.table!.rows.map((r) => r[6])).toEqual(["Not finished", "Review due"]);
  });

  it("holds an adverse decision against the RoPA until the basis changes, and checks the link, the basis and children", () => {
    const against = assessment({ id: "l2", name: "Staff location tracking", outcome: "overridden" });
    const s = section(
      {
        activities: [activity(), cctv({ involvesChildren: true })],
        assessments: [
          assessment({ safeguards: "" }),
          against,
          assessment({ id: "l3", name: "Fee arrears", activityId: "a1" }),
          assessment({ id: "l4", name: "Old note", activityId: null }),
        ],
      },
      "lia",
    );
    expect(fact(s, "Found against the processing")).toBe("1");
    expect(s.open).toEqual([
      "Staff location tracking found that people's rights outweigh the interest, but the RoPA still relies on legitimate interests for CCTV.",
      "Not linked to a processing activity: Old note.",
      "CCTV involves children's data, but CCTV at the gate doesn't record the safeguards that protect them.",
      "Fee arrears is recorded for Fee payments, whose lawful basis in the RoPA isn't legitimate interests.",
    ]);

    const moved = section({ activities: [activity(), cctv({ lawfulBasis: "consent" })], assessments: [against], consents: [consent({ activityId: "a4" })] }, "lia");
    expect(moved.open).toEqual([]);
    expect(moved.table!.rows[0][6]).toBe("Not justified");
  });
});

describe("data sharing", () => {
  const sharing = (over: Partial<ReportSharing> = {}): ReportSharing => ({
    id: "s1",
    recipient: "County office",
    activityId: "a1",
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
    reviewOn: "2027-01-05",
    ...over,
  });

  it("has nothing open with none on record, or when each is in order", () => {
    expect(section({}, "sharing")).toMatchObject({ open: [], table: undefined });
    const s = section({ sharing: [sharing(), sharing({ id: "s2", recipient: "KRA", legalDuty: "Income Tax Act", agreementSignedOn: null, agreementRef: "", retention: "", safeguards: "" })] }, "sharing");
    expect(s.open).toEqual([]);
    expect(fact(s, "Routine sharing that needs an agreement")).toBe("1");
    expect(fact(s, "Of those, with one")).toBe("1");
    expect(fact(s, "Recorded as required by law")).toBe("1");
    expect(s.table!.rows[1]).toEqual(["KRA", "Fee payments", "We give them data", "Routine, required by law", "—", "5 Jan 2027", "Complete"]);
  });

  it("reports what each record is missing", () => {
    const s = section(
      {
        sharing: [
          sharing({ recipient: "No agreement", agreementSignedOn: null, agreementRef: "" }),
          sharing({ id: "s2", recipient: "No request", frequency: "one_off", agreementSignedOn: null }),
          sharing({ id: "s3", recipient: "No safeguards", safeguards: "" }),
          sharing({ id: "s4", recipient: "Lost paper", agreementRef: "" }),
          sharing({ id: "s5", recipient: "Old terms", reviewOn: "2026-10-01" }),
          sharing({ id: "s6", recipient: "Unlinked", activityId: null }),
          sharing({ id: "s7", recipient: "Abroad", outsideKenya: true }),
        ],
      },
      "sharing",
    );
    expect(s.open).toEqual([
      "No agreement is recorded for routine sharing with: No agreement.",
      "No written request is recorded for one-off sharing with: No request.",
      "What is shared, why, how long it's kept or how it's protected isn't recorded for: No safeguards.",
      "Where the agreement or request is kept isn't recorded for: Lost paper.",
      "The sharing with Old terms was due for review on 1 Oct 2026.",
      "Not linked to a processing activity: Unlinked.",
      "Outside Kenya, but the RoPA or the transfer records don't show data going to: Abroad.",
    ]);
  });
});

describe("transfers outside Kenya", () => {
  it("has nothing to say when nothing leaves Kenya", () => {
    const s = section({}, "transfer");
    expect(fact(s, "Activities sending data outside Kenya")).toBe("0");
    expect(s.table).toBeUndefined();
    expect(s.open).toEqual([]);
  });

  it("reports an activity sending data abroad with no transfer record, whichever role it is in", () => {
    const s = section({ activities: [activity(), mailing(), mailing({ id: "a7", name: "Client backups", role: "processor" })] }, "transfer");
    expect(fact(s, "Activities sending data outside Kenya")).toBe("2");
    expect(fact(s, "Of those, with a transfer record")).toBe("0");
    expect(s.open).toEqual(["No transfer record says what sending data outside Kenya relies on for: Mailing list, Client backups."]);
  });

  it("is satisfied by a finished record", () => {
    const s = section({ activities: [activity(), mailing()], transfers: [transfer()] }, "transfer");
    expect(fact(s, "Of those, with a transfer record")).toBe("1");
    expect(s.open).toEqual([]);
    expect(s.table!.rows).toEqual([
      ["Mailchimp", "Mailing list", "United States", "Appropriate safeguards, such as contract clauses", "1 Mar 2027", "In place"],
    ]);
  });

  it("reports what is unfinished, due for review or without proof", () => {
    const s = section(
      {
        activities: [activity(), mailing()],
        transfers: [
          transfer({ basis: "pending", basisDetail: "", evidence: "" }),
          transfer({ id: "t2", recipient: "Google Workspace", reviewOn: "2026-10-01", evidence: "" }),
        ],
      },
      "transfer",
    );
    expect(s.open).toEqual([
      "Not finished, so they don't yet show what the transfer relies on: Mailchimp.",
      "The transfer to Google Workspace was due for review on 1 Oct 2026.",
      "Where the proof is kept isn't recorded for: Google Workspace.",
    ]);
    expect(s.table!.rows.map((r) => r[5])).toEqual(["Not finished", "Not finished"]);
  });

  it("reports no condition on passing the data on, and counts impact assessments", () => {
    const s = section(
      {
        activities: [activity(), mailing()],
        transfers: [transfer({ onwardTerms: "", dataSent: "" }), transfer({ id: "t2", recipient: "Google Workspace", impactAssessedOn: "2026-09-01" })],
      },
      "transfer",
    );
    expect(s.open).toEqual([
      "What personal data is sent isn't recorded for: Mailchimp.",
      "No condition is recorded against passing the data on to another country (reg. 47) for: Mailchimp.",
    ]);
    expect(s.table!.rows.map((r) => r[5])).toEqual(["Not finished", "In place"]);
    expect(fact(s, "With an impact assessment (ODPC guidance, where it applies)")).toBe("1");
  });

  it("checks consent for sensitive data, the link and what the RoPA says", () => {
    const s = section(
      {
        activities: [activity(), mailing({ sensitiveCategories: ["Health data"] })],
        transfers: [
          transfer(),
          transfer({ id: "t2", recipient: "Clinic system", subjectConsent: "Asked on the registration form" }),
          transfer({ id: "t3", recipient: "Payroll Bureau", activityId: "a1" }),
          transfer({ id: "t4", recipient: "Old host", activityId: null }),
        ],
      },
      "transfer",
    );
    expect(s.open).toEqual([
      "Mailing list involves sensitive personal data, but the transfer to Mailchimp doesn't record people's consent (s.49).",
      "Not linked to a processing activity: Old host.",
      "The transfer to Payroll Bureau is recorded for Fee payments, which the RoPA doesn't say sends data outside Kenya.",
    ]);
  });
});

describe("processors", () => {
  it("reports missing contracts, overdue reviews and unchecked security", () => {
    const s = section(
      {
        processors: [
          processor(),
          processor({ id: "p2", name: "SMS Gateway", contractSignedOn: null, contractReviewOn: null, guarantees: "" }),
          processor({ id: "p3", name: "School system", contractReviewOn: "2026-10-01" }),
        ],
      },
      "processor",
    );
    expect(fact(s, "Processors on the register")).toBe("3");
    expect(fact(s, "With a written contract")).toBe("2");
    expect(s.open).toEqual([
      "No written contract is recorded with: SMS Gateway.",
      "The contract with School system was due for review on 1 Oct 2026.",
      "How their security was checked isn't recorded for: SMS Gateway.",
    ]);
    expect(s.table!.rows[1]).toEqual(["SMS Gateway", "Runs payroll", "Nairobi", "—", "—", "No written contract"]);
  });

  it("notices a processor abroad whose activities record no transfer", () => {
    const abroad = processor({ outsideKenya: true, location: "" });
    const s = section({ processors: [abroad] }, "processor");
    expect(fact(s, "Holding data outside Kenya")).toBe("1");
    expect(s.table!.rows[0][2]).toBe("Outside Kenya");
    expect(s.open).toEqual(["Payroll Bureau holds data outside Kenya, but the RoPA records no transfer for: Fee payments."]);

    // Its sub-processor abroad says nothing new about the same activities.
    const host = { processorId: "p1", name: "Cloud Host", location: "Ireland", outsideKenya: true, authorisedOn: "2026-02-01", sameTerms: true };
    expect(section({ processors: [abroad], subProcessors: [host] }, "processor").open).toEqual(s.open);

    const recorded = section({ processors: [abroad], activities: [activity({ crossBorder: true, transferSafeguards: "Standard clauses" })] }, "processor");
    expect(recorded.open).toEqual([]);
  });

  it("reports sub-processors nobody authorised, without confirmed terms, or abroad with no transfer recorded", () => {
    const sub = { processorId: "p1", name: "Cloud Host", location: "Nairobi", outsideKenya: false, authorisedOn: "2026-02-01", sameTerms: true };
    const fine = section({ subProcessors: [sub] }, "processor");
    expect(fact(fine, "Sub-processors they use")).toBe("1");
    expect(fine.open).toEqual([]);

    const s = section(
      { subProcessors: [sub, { ...sub, name: "Mailer", authorisedOn: null }, { ...sub, name: "Backup Co", sameTerms: false, outsideKenya: true }] },
      "processor",
    );
    expect(s.open).toEqual([
      "No authorisation is recorded for Payroll Bureau to use: Mailer.",
      "Whether the same contract terms apply isn't confirmed for those Payroll Bureau uses: Backup Co.",
      "Payroll Bureau passes data outside Kenya to Backup Co, but the RoPA records no transfer for: Fee payments.",
    ]);
  });

  it("reports a sub-processor abroad that no transfer record names", () => {
    const sub = { processorId: "p1", name: "Cloud Host", location: "Ireland", outsideKenya: true, authorisedOn: "2026-02-01", sameTerms: true };
    const activities = [activity({ crossBorder: true, transferSafeguards: "Standard clauses" })];
    const transfer = { id: "t1", recipient: "Someone Else", activityId: "a1", countries: "Ireland", basis: "safeguards", basisDetail: "Clauses", reviewOn: null, subjectConsent: "", evidence: "File", dataSent: "Names", onwardTerms: "Clause 9", impactAssessedOn: null };
    expect(section({ subProcessors: [sub], activities, transfers: [transfer] }, "processor").open).toEqual([
      "No transfer record names those outside Kenya that Payroll Bureau passes data to: Cloud Host.",
    ]);
    expect(section({ subProcessors: [sub], activities, transfers: [{ ...transfer, recipient: "Cloud Host" }] }, "processor").open).toEqual([]);

    const unlinked = section({ subProcessors: [sub], activities, processorLinks: [] }, "processor").open;
    expect(unlinked).toContain("Payroll Bureau passes data outside Kenya to Cloud Host, but no processing activity is linked to it, so the transfer can't be checked.");
    expect(section({ subProcessors: [{ ...sub, outsideKenya: false }], processorLinks: [] }, "processor").open.join()).not.toContain("passes data outside Kenya");
  });
});

describe("disposal", () => {
  it("says when nothing is recorded, unless there is no RoPA to dispose from", () => {
    expect(section({ disposals: [] }, "disposal").open).toEqual(["No disposal of personal data, or check that nothing had to go, is recorded."]);
    expect(section({ activities: [], disposals: [] }, "disposal").open).toEqual([]);
  });

  it("counts the period's disposals and names them by activity", () => {
    const s = section(
      {
        activities: [activity(), newsletter()],
        disposals: [
          disposal(),
          disposal({ id: "x2", activityId: null, disposedOn: "2026-08-01", nextOn: null, recordCount: null, method: "deleted", reason: "erasure" }),
          disposal({ id: "x3", disposedOn: "2025-06-30", nextOn: "2026-06-30" }),
        ],
      },
      "disposal",
    );
    expect(fact(s, "Disposals in the period")).toBe("2");
    expect(fact(s, "Records disposed of in the period")).toBe("40, with 1 disposal not counted");
    expect(fact(s, "Most recent disposal")).toBe("1 Aug 2026");
    expect(fact(s, "Activities with a disposal or check on record")).toBe("1 of 2");
    // The 2025 disposal was followed up in June 2026, so it is neither due nor in the period.
    expect(s.table?.rows).toEqual([
      ["1 Aug 2026", "No activity linked", "Someone asked for erasure", "Deleted from systems", "Not counted", "—", "Done"],
      ["30 Jun 2026", "Fee payments", "Retention period ended", "Shredded or destroyed", "40", "30 Jun 2027", "Done"],
    ]);
    expect(s.open).toEqual([]);
  });

  it("reports a next round that has come due, and proof that isn't recorded", () => {
    const s = section({ disposals: [disposal({ disposedOn: "2025-09-01", nextOn: "2026-09-01", evidence: "" })] }, "disposal");
    expect(s.table?.rows).toHaveLength(1);
    expect(s.open).toEqual([
      "The next round after 1 Sept 2025 for Fee payments was due on 1 Sept 2026.",
      "Where the proof is kept isn't recorded for the disposal on: 1 Sept 2025.",
    ]);
  });

  it("counts a check that found nothing as a round, not as a disposal", () => {
    const s = section(
      {
        disposals: [
          disposal({ disposedOn: "2025-09-01", nextOn: "2026-09-01" }),
          disposal({ id: "x2", disposedOn: "2026-09-02", nextOn: null, recordCount: null, method: "none", reason: "none", evidence: "" }),
        ],
      },
      "disposal",
    );
    expect(s.open).toEqual(["Where the proof is kept isn't recorded for the check on: 2 Sept 2026."]);
    expect(fact(s, "Disposals in the period")).toBe("0");
    expect(fact(s, "Checks in the period that found nothing to dispose of")).toBe("1");
    expect(fact(s, "Records disposed of in the period")).toBe("0");
    expect(fact(s, "Most recent disposal")).toBe("1 Sept 2025");
    expect(s.table?.rows[0].slice(2, 5)).toEqual(["Retention check", "Nothing had to go", "—"]);
  });

  it("says when the last disposal is more than a year old", () => {
    const s = section({ disposals: [disposal({ disposedOn: "2025-09-01", nextOn: null })] }, "disposal");
    expect(s.open).toEqual(["No disposal or retention check is recorded in the last 12 months. The most recent was on 1 Sept 2025."]);
  });

  it("reports a round its retention period says is due, when no disposal set a date", () => {
    const cctv = activity({ retentionLength: 30, retentionUnit: "days", retentionFrom: "recording" });
    const s = section({ activities: [cctv], disposals: [disposal({ disposedOn: "2026-08-20", nextOn: null })] }, "disposal");
    expect(fact(s, "Activities giving their retention period as a length")).toBe("1 of 1");
    expect(s.open).toEqual(["Going through the Fee payments data was due on 19 Sept 2026, given its retention period of 30 days from recording."]);
  });

  it("leaves a due date a disposal set to that disposal, and doesn't count an erasure as a round", () => {
    const s = section(
      {
        activities: [activity({ retentionLength: 7, retentionUnit: "years", retentionFrom: "the payment" })],
        disposals: [
          disposal({ disposedOn: "2025-09-01", nextOn: "2026-09-01" }),
          disposal({ id: "x2", disposedOn: "2026-09-15", nextOn: null, reason: "erasure" }),
        ],
      },
      "disposal",
    );
    expect(s.open).toEqual(["The next round after 1 Sept 2025 for Fee payments was due on 1 Sept 2026."]);
  });
});

describe("training", () => {
  it("says when nothing is recorded", () => {
    const s = section({ training: [] }, "training");
    expect(s.open).toEqual(["No data protection training is recorded."]);
    expect(fact(s, "Most recent session")).toBe("None recorded");
    expect(s.table).toBeUndefined();
  });

  it("counts the sessions and attendances in the period", () => {
    const s = section(
      {
        training: [
          training(),
          training({ id: "t2", title: "Accounts office briefing", heldOn: "2026-08-14", attendeeCount: null }),
          training({ id: "t3", title: "Old induction", heldOn: "2024-02-01", refresherOn: null }),
        ],
      },
      "training",
    );
    expect(fact(s, "Sessions held in the period")).toBe("2");
    expect(fact(s, "Attendances at those sessions")).toBe("12, with 1 session not counted");
    expect(fact(s, "Most recent session")).toBe("14 Aug 2026");
    expect(s.table!.rows).toEqual([
      ["14 Aug 2026", "Accounts office briefing", "All staff", "Not counted", "2 Mar 2027", "Up to date"],
      ["2 Mar 2026", "Staff induction", "All staff", "12", "2 Mar 2027", "Up to date"],
    ]);
    expect(s.open).toEqual([]);
  });

  it("keeps an older session on while its refresher is outstanding", () => {
    const old = training({ heldOn: "2025-09-01", refresherOn: "2026-09-01", evidence: "" });
    const s = section({ training: [old] }, "training");
    expect(fact(s, "Sessions held in the period")).toBe("0");
    expect(s.open).toEqual([
      "The refresher for Staff induction, held 1 Sept 2025, was due on 1 Sept 2026.",
      "Where the attendance record is kept isn't recorded for: Staff induction.",
    ]);
    expect(s.table!.rows[0][5]).toBe("Refresher due");
  });

  it("stops asking once a later session is recorded as the refresher", () => {
    const old = training({ heldOn: "2025-09-01", refresherOn: "2026-09-01" });
    const s = section({ training: [old, training({ id: "t2", title: "Staff refresher", heldOn: "2026-09-20", refresherOn: "2027-09-20", refreshesId: "t1" })] }, "training");
    expect(s.open).toEqual([]);
    expect(s.table!.rows.map((r) => r[1])).toEqual(["Staff refresher"]);
  });

  it("says when the last session is more than a year old and nothing else is due", () => {
    const s = section({ training: [training({ heldOn: "2025-06-01", refresherOn: null })] }, "training");
    expect(s.open).toEqual(["No training is recorded in the last 12 months. The most recent session was on 1 Jun 2025."]);
    expect(s.table).toBeUndefined();
  });
});

describe("policies", () => {
  it("says when nothing is recorded, and when the data protection policy itself is missing", () => {
    expect(section({ policies: [] }, "policy").open).toEqual(["No data protection policy or procedure is recorded."]);
    const s = section({ policies: [policy({ title: "Breach Response Plan", kind: "breach" })] }, "policy");
    expect(s.open).toEqual(["No data protection policy is on the register."]);
  });

  it("lists every policy by title with where it stands", () => {
    const s = section(
      {
        policies: [
          policy({ id: "y2", title: "Retention Schedule", kind: "retention", owner: "", publishedOn: null, approvedOn: "2025-09-01", reviewOn: "2026-09-01" }),
          policy(),
          policy({ id: "y3", title: "Breach Response Plan", kind: "breach", publishedOn: null, approvedOn: null, reviewOn: null, location: "" }),
        ],
      },
      "policy",
    );
    expect(fact(s, "Policies on the register")).toBe("3");
    expect(fact(s, "Approved")).toBe("2");
    expect(fact(s, "Due for review")).toBe("1");
    expect(s.table?.rows).toEqual([
      ["Breach Response Plan", "Breach response plan", "The Bursar", "—", "—", "—", "Not approved"],
      ["Data Protection Policy", "Data protection policy", "The Bursar", "1 Feb 2026", "3 Feb 2026", "1 Feb 2027", "In place"],
      ["Retention Schedule", "Retention and disposal schedule", "—", "1 Sept 2025", "—", "1 Sept 2026", "Review due"],
    ]);
    expect(s.open).toEqual([
      "Not yet approved: Breach Response Plan.",
      "Retention Schedule was due for review on 1 Sept 2026.",
      "Where the document is kept isn't recorded for: Breach Response Plan.",
    ]);
  });

  it("reports a data protection policy that isn't published, and counts what it covers", () => {
    const s = section({ policies: [policy({ publishedOn: null, topics: ["rights", "vendors"] })] }, "policy");
    expect(s.open).toEqual(["Data Protection Policy isn't recorded as published (reg. 23(1))."]);
    expect(fact(s, "Topics covered by Data Protection Policy (reg. 23(2) and ODPC guidance)")).toBe("2 of 17");
    expect(section({ policies: [policy({ publishedOn: "2026-01-05" })] }, "policy").open).toEqual([
      "Data Protection Policy was last published on 5 Jan 2026, before the version approved on 1 Feb 2026.",
    ]);
  });
});
