import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@/db";
import {
  activityLog,
  breaches,
  complaints,
  internalComplaints,
  disposals,
  dpias,
  interestAssessments,
  particularChanges,
  policies,
  processingActivities,
  sharingRecords,
  transfers,
  consentRecords,
  processors,
  registrations,
  subjectRequests,
  trainingSessions,
  users,
  type ActivityArea,
  type Breach,
  type Complaint,
  type InternalComplaint,
  type Disposal,
  type Dpia,
  type InterestAssessment,
  type ParticularChange,
  type SharingRecord,
  type Transfer,
  type Organization,
  type Policy,
  type ProcessingActivity,
  type ConsentRecord,
  type Processor,
  type SubProcessor,
  type Registration,
  type SubjectRequest,
  type TrainingSession,
} from "@/db/schema";
import { formatDate } from "./dates";
import { isCheck } from "./disposal";
import { kindInfo as complaintKindInfo } from "./complaint";
import type { RequestKind } from "./subject-request";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export interface ActivityEntry {
  orgId: string;
  /** null for something Kinga did itself, rather than someone in the organisation. */
  actorId: string | null;
  /** Stands in for the actor's name where there's no actor. */
  actorName?: string;
  area: ActivityArea;
  subjectId?: string | null;
  /** Follows the actor's name, e.g. "edited the controller registration (expiry date)". */
  summary: string;
}

/**
 * Adds entries to the activity log. Call it inside the transaction that makes
 * the change, so the change and its entry are saved together or not at all.
 * The actor's name is copied from their account as it is now, or is the
 * `actorName` given for a change Kinga made itself.
 */
export async function recordActivity(tx: Db | Tx, entries: ActivityEntry | ActivityEntry[], now: Date = new Date()) {
  const rows = Array.isArray(entries) ? entries : [entries];
  if (rows.length === 0) return;
  await tx.insert(activityLog).values(
    rows.map((e) => ({
      orgId: e.orgId,
      actorId: e.actorId,
      actorName: e.actorId
        ? sql`coalesce((select ${users.name} from ${users} where ${users.id} = ${e.actorId}), '')`
        : (e.actorName ?? "Kinga"),
      area: e.area,
      subjectId: e.subjectId ?? null,
      summary: e.summary,
      createdAt: now,
    })),
  );
}

// ---------------------------------------------------------------------------
// Describing changes.
// ---------------------------------------------------------------------------

/** The fields each kind of record names when it's edited, as the form labels them. */
export const FIELD_LABELS = {
  registration: {
    role: "registered as",
    certificateNumber: "certificate number",
    appliedOn: "application date",
    issuedOn: "issue date",
    expiresOn: "expiry date",
    notes: "notes",
  } satisfies Partial<Record<keyof Registration, string>>,
  particulars: {
    role: "registration",
    changedOn: "date of the change",
    description: "what changed",
    notifiedOn: "ODPC notified on",
    notifiedHow: "how the ODPC was told",
    notes: "notes",
  } satisfies Partial<Record<keyof ParticularChange, string>>,
  ropa: {
    name: "name",
    purpose: "purpose",
    lawfulBasis: "lawful basis",
    role: "controller or processor",
    provision: "whether giving the data is required",
    owner: "responsible person",
    dataSubjects: "data subjects",
    dataCategories: "personal data",
    sensitiveCategories: "sensitive data",
    sensitiveDataGround: "what allows the sensitive data",
    sensitiveDataBasis: "what the sensitive data ground rests on",
    healthDataCondition: "who handles the health data",
    sensitiveDataSafeguards: "safeguards for the sensitive data",
    indirectCollection: "data collected from others",
    indirectSources: "where data from others comes from",
    indirectCollectionGrounds: "what allows collecting data from others",
    indirectCollectionNotice: "how people are told their data came from others",
    recipients: "recipients",
    crossBorder: "transfers outside Kenya",
    transferCountries: "transfer countries",
    transferSafeguards: "transfer safeguards",
    kenyaDataPurpose: "purpose that keeps the data in Kenya",
    kenyaHosting: "how the data is kept in Kenya",
    kenyaDataCentre: "data centre in Kenya",
    retentionPeriod: "retention period",
    retentionLength: "retention length",
    retentionUnit: "retention unit",
    retentionFrom: "what retention counts from",
    securityMeasures: "security measures",
    systems: "systems",
    systematicMonitoring: "systematic monitoring",
    largeScale: "large scale",
    largeScaleReuse: "large-scale use for a new purpose",
    combinesDatasets: "combined datasets",
    vulnerableGroups: "vulnerable groups",
    newTechnology: "new technology",
    limitsRights: "processing that prevents people using a right",
    riskIncreased: "a change that may raise the risk",
    involvesChildren: "children's data",
    childAgeCheck: "how a child's data is told apart",
    childCounselling: "counselling or child protection services only",
    parentalConsent: "how a parent or guardian consents",
    childSafeguards: "how children are protected",
    automatedDecisions: "automated decisions",
    automatedDecisionGround: "what allows the automated decisions",
    automatedDecisionLogic: "how the automated decisions are made",
    automatedDecisionReview: "how people ask for a person to reconsider",
    automatedDecisionChecks: "checks for errors and bias",
    usesAi: "use of AI",
    aiSystem: "which AI is used",
    aiRisk: "whether the AI is high risk",
    aiNotice: "what people are told about the AI",
    aiTrainingData: "where the AI's training data came from",
    aiReviewer: "who checks the AI's results",
    aiAssessedOn: "when the AI was last assessed",
    directMarketing: "direct marketing",
    marketingGround: "what allows the marketing",
    marketingChannels: "how people are marketed to",
    marketingOptOut: "how people opt out of marketing",
    marketingOptOutRecords: "where marketing opt-outs are kept",
  } satisfies Partial<Record<keyof ProcessingActivity, string>>,
  breach: {
    title: "title",
    kind: "type of breach",
    role: "controller or processor",
    discoveredAt: "when you became aware",
    occurredAt: "when it happened",
    description: "description",
    discoveryNotes: "how you became aware",
    dataSubjects: "who is affected",
    approxSubjects: "number affected",
    dataCategories: "personal data",
    sensitiveCategories: "sensitive data",
    activityIds: "processing activities",
    dataUnintelligible: "encrypted or unreadable",
    listedData: "data the law treats as a real risk",
    listedDataNone: "whether any listed data was exposed",
    unlikelyConfirmed: "harm unlikely despite listed data",
    risk: "risk",
    riskNotes: "likely consequences",
    measures: "measures",
    subjectAdvice: "advice to affected people",
    unauthorisedParty: "who got the data",
    contactPerson: "contact person",
    notifiedAt: "notified on",
    notificationRef: "reference number",
    delayReason: "reasons for delay",
    subjectsNotifiedAt: "affected people notified on",
    subjectsNotifiedHow: "how affected people were notified",
    noSubjectNoticeGround: "reason for not telling affected people",
    noSubjectNoticeReason: "explanation for not telling affected people",
    closedAt: "closed on",
    lessons: "lessons learned",
  } satisfies Partial<Record<keyof Breach | "activityIds", string>>,
  dpia: {
    title: "title",
    activityId: "processing activity",
    assessor: "prepared by",
    description: "description",
    purposes: "purposes and benefits",
    necessity: "necessity and proportionality",
    consultation: "who you consulted",
    conclusion: "conclusion",
    risks: "risks",
    approvedBy: "approved by",
    approvedOn: "approved on",
    reviewedOn: "last reviewed on",
    reviewOn: "review by",
    odpcConsultedOn: "sent to the ODPC on",
    odpcRepliedOn: "ODPC replied on",
    odpcReply: "ODPC's reply",
  } satisfies Partial<Record<keyof Dpia | "risks", string>>,
  request: {
    kind: "type of request",
    receivedOn: "received on",
    details: "details",
    channel: "how it arrived",
    requesterName: "data subject",
    requesterContact: "contact details",
    representative: "made on their behalf by",
    representativeAuthority: "what shows they may act for them",
    identityCheck: "identity check",
    outcome: "outcome",
    respondedOn: "responded on",
    response: "response",
    reviewedBy: "who reconsidered the decision",
    reviewConsidered: "what they took into account",
    thirdParties: "whether third parties were told",
    thirdPartiesToldOn: "third parties told on",
    thirdPartiesNotes: "notes on third parties",
    liftToldOn: "told them about lifting the restriction on",
    liftedOn: "restriction lifted on",
    liftNotes: "notes on lifting the restriction",
  } satisfies Partial<Record<keyof SubjectRequest, string>>,
  complaint: {
    kind: "what the ODPC sent",
    reference: "ODPC reference",
    receivedOn: "received on",
    dueOn: "deadline",
    complainant: "complainant",
    summary: "what it is about",
    handledBy: "who is handling it",
    respondedOn: "responded on",
    response: "response",
    reviewAppliedOn: "review asked for on",
    reviewOutcome: "what the review decided",
    closedOn: "closed on",
    outcome: "how it ended",
  } satisfies Partial<Record<keyof Complaint, string>>,
  internalComplaint: {
    receivedOn: "received on",
    kind: "what it's about",
    activityId: "processing activity",
    summary: "what they say happened",
    complainant: "who complained",
    onBehalf: "for someone else",
    authorityProof: "proof they may act",
    handledBy: "who is dealing with it",
    replyBy: "reply by",
    actionTaken: "what was done",
    repliedOn: "replied on",
    toldOfOdpc: "told of the Data Commissioner",
    notes: "notes",
  } satisfies Partial<Record<keyof InternalComplaint, string>>,
  processor: {
    name: "name",
    service: "what they do",
    contact: "contact details",
    activityIds: "processing activities",
    location: "where they hold the data",
    outsideKenya: "outside Kenya",
    guarantees: "security checks",
    contractSignedOn: "contract signed on",
    contractRef: "contract reference",
    contractReviewOn: "contract review date",
    notes: "notes",
  } satisfies Partial<Record<keyof Processor | "activityIds", string>>,
  subProcessor: {
    name: "name",
    service: "what they do",
    location: "where they hold the data",
    outsideKenya: "outside Kenya",
    authorisedOn: "authorised on",
    authorisationRef: "where the authorisation is kept",
    sameTerms: "whether the same terms apply",
    notes: "notes",
  } satisfies Partial<Record<keyof SubProcessor, string>>,
  training: {
    title: "title",
    heldOn: "date held",
    provider: "who ran it",
    audience: "who it was for",
    attendeeCount: "number attending",
    topics: "what it covered",
    evidence: "where the attendance record is kept",
    refresherOn: "refresher date",
    refreshesId: "session it refreshes",
    notes: "notes",
  } satisfies Partial<Record<keyof TrainingSession, string>>,
  consent: {
    name: "what people agree to",
    activityId: "processing activity",
    wording: "wording",
    method: "how it's given",
    collection: "where it's asked",
    evidence: "where the proof is kept",
    withdrawal: "how to withdraw",
    parental: "given by a parent or guardian",
    guardianCheck: "parent or guardian check",
    conditional: "service depends on it",
    inUseFrom: "in use from",
    reviewOn: "review date",
    notes: "notes",
  } satisfies Partial<Record<keyof ConsentRecord, string>>,
  disposal: {
    description: "what was disposed of",
    activityId: "processing activity",
    disposedOn: "date disposed of",
    method: "how",
    reason: "why",
    recordCount: "number of records",
    authorisedBy: "who authorised it",
    carriedOutBy: "who carried it out",
    evidence: "where the proof is kept",
    nextOn: "next disposal date",
    notes: "notes",
  } satisfies Partial<Record<keyof Disposal, string>>,
  policy: {
    title: "title",
    kind: "kind of document",
    version: "version",
    owner: "who is responsible",
    approvedBy: "who approved it",
    approvedOn: "approval date",
    reviewOn: "review date",
    location: "where it is kept",
    communicated: "how staff were told",
    publishedOn: "publication date",
    publishedAt: "where it was published",
    topics: "what it covers",
    notes: "notes",
  } satisfies Partial<Record<keyof Policy, string>>,
  lia: {
    name: "name",
    activityId: "processing activity",
    interest: "the interest",
    necessity: "why it's necessary",
    impact: "what it means for people",
    safeguards: "safeguards",
    objection: "how to object",
    outcome: "decision",
    decidedBy: "who decided",
    decidedOn: "decision date",
    reviewOn: "review date",
    notes: "notes",
  } satisfies Partial<Record<keyof InterestAssessment, string>>,
  transfer: {
    recipient: "recipient",
    activityId: "processing activity",
    countries: "countries",
    dataSent: "data sent",
    basis: "what it relies on",
    basisDetail: "what the basis rests on",
    subjectConsent: "consent for sensitive data",
    evidence: "where the proof is kept",
    onwardTerms: "terms on passing the data on",
    impactAssessedOn: "impact assessment date",
    impactFindings: "impact assessment findings",
    cloudProvider: "whether it's a cloud provider",
    cloudChecks: "cloud provider checks",
    startedOn: "start date",
    reviewOn: "review date",
    notes: "notes",
  } satisfies Partial<Record<keyof Transfer, string>>,
  sharing: {
    recipient: "organisation",
    activityId: "processing activity",
    direction: "which way the data goes",
    frequency: "routine or one-off",
    outsideKenya: "outside Kenya",
    dataShared: "data shared",
    purpose: "purpose",
    retention: "how long it's kept",
    safeguards: "safeguards",
    legalDuty: "law that requires it",
    requestedOn: "request date",
    requestRef: "where the request is kept",
    agreementSignedOn: "agreement date",
    agreementRef: "where the agreement is kept",
    startedOn: "start date",
    reviewOn: "review date",
    notes: "notes",
  } satisfies Partial<Record<keyof SharingRecord, string>>,
  organization: {
    name: "name",
    sector: "sector",
    kind: "type of organisation",
    size: "size",
    kraPin: "KRA PIN",
    reminderEmail: "where reminders go",
    privacyContact: "privacy contact",
    privacyEmail: "privacy email",
    privacyPhone: "privacy phone",
    address: "address",
    dpoDesignated: "whether there's a data protection officer",
    dpoName: "data protection officer",
    dpoEmail: "data protection officer's email",
    dpoPhone: "data protection officer's phone",
    dpoJobTitle: "data protection officer's job title",
    dpoType: "whether the data protection officer is internal, external or shared",
    dpoAppointedOn: "when the data protection officer was appointed",
    dpoNotifiedOn: "when the Data Commissioner was sent the DPO's details",
  } satisfies Partial<Record<keyof Organization, string>>,
};

/** Treats a cleared field ("" or null) as one value, and compares dates and lists by content. */
function comparable(value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  if (value instanceof Date) return String(value.getTime());
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/** The labels of the fields whose value differs between `before` and `after`, in label order. */
export function changedFields(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  labels: Record<string, string>,
): string[] {
  return Object.entries(labels)
    .filter(([key]) => key in after && comparable(before[key]) !== comparable(after[key]))
    .map(([, label]) => label);
}

/** "edited the DPIA “CCTV” (risks, conclusion)", or null when nothing changed. */
export function editSummary(noun: string, fields: string[]): string | null {
  return fields.length === 0 ? null : `edited ${noun} (${fields.join(", ")})`;
}

const quoted = (text: string) => `“${text}”`;

const REQUEST_NOUN: Record<RequestKind, string> = {
  access: "access",
  rectification: "correction",
  erasure: "erasure",
  restriction: "restriction",
  objection: "objection",
  portability: "portability",
  marketing: "marketing opt-out",
  automated: "automated decision review",
  anonymity: "anonymity",
};

/**
 * How entries name each kind of record. A request is named by its type and
 * date, not the requester, so the log doesn't keep a data subject's name
 * after the request itself is deleted. Complaints are named the same
 * way, leaving out the complainant, and a disposal by its date, since its
 * description may say whose records went.
 */
export const describe = {
  registration: (r: Pick<Registration, "role">) => `the ${r.role} registration`,
  particulars: (c: Pick<ParticularChange, "changedOn">) => `the change of registered particulars on ${formatDate(c.changedOn)}`,
  ropa: (a: Pick<ProcessingActivity, "name">) => `the RoPA activity ${quoted(a.name)}`,
  breach: (b: Pick<Breach, "title">) => `the breach ${quoted(b.title)}`,
  dpia: (d: Pick<Dpia, "title">) => `the DPIA ${quoted(d.title)}`,
  request: (r: Pick<SubjectRequest, "kind" | "receivedOn">) =>
    `the ${REQUEST_NOUN[r.kind as RequestKind]} request received ${formatDate(r.receivedOn)}`,
  complaint: (c: Pick<Complaint, "kind" | "receivedOn">) => `the ODPC ${complaintKindInfo(c.kind).short} received ${formatDate(c.receivedOn)}`,
  internalComplaint: (c: Pick<InternalComplaint, "receivedOn">) => `the internal complaint received ${formatDate(c.receivedOn)}`,
  processor: (p: Pick<Processor, "name">) => `the processor ${quoted(p.name)}`,
  subProcessor: (s: Pick<SubProcessor, "name">, p: Pick<Processor, "name">) => `${quoted(s.name)}, a sub-processor of ${quoted(p.name)}`,
  training: (t: Pick<TrainingSession, "title">) => `the training session ${quoted(t.title)}`,
  consent: (c: Pick<ConsentRecord, "name">) => `the consent record ${quoted(c.name)}`,
  disposal: (d: Pick<Disposal, "disposedOn"> & { method?: string }) => `the ${isCheck(d) ? "retention check" : "disposal"} on ${formatDate(d.disposedOn)}`,
  policy: (p: Pick<Policy, "title">) => `the policy ${quoted(p.title)}`,
  lia: (l: Pick<InterestAssessment, "name">) => `the legitimate interest assessment ${quoted(l.name)}`,
  transfer: (t: Pick<Transfer, "recipient">) => `the transfer to ${t.recipient}`,
  sharing: (s: Pick<SharingRecord, "recipient">) => `the data sharing with ${s.recipient}`,
};

// ---------------------------------------------------------------------------
// Reading the log.
// ---------------------------------------------------------------------------

export const ACTIVITY_AREAS: Record<ActivityArea, string> = {
  registration: "ODPC registration",
  particulars: "Registered particulars",
  ropa: "Records of processing",
  dpia: "Impact assessments",
  breach: "Data breaches",
  request: "Data subject requests",
  complaint: "ODPC complaints",
  internal_complaint: "Internal complaints",
  processor: "Processors",
  training: "Staff training",
  consent: "Consent records",
  disposal: "Data disposal",
  policy: "Policies",
  lia: "Legitimate interests",
  transfer: "Transfers outside Kenya",
  sharing: "Data sharing",
  team: "Team",
  organization: "Settings",
  billing: "Billing",
};

export const ACTIVITY_PAGE_SIZE = 50;

export type ActivityRow = typeof activityLog.$inferSelect;

/**
 * A page of the organisation's log, newest first. Pass the last entry's id
 * as `before` for the next page. Entries saved together share a time, so the
 * id breaks ties.
 */
export async function listActivity(
  db: Db,
  orgId: string,
  opts: { area?: ActivityArea; before?: string; limit?: number } = {},
): Promise<{ rows: ActivityRow[]; more: boolean }> {
  const limit = opts.limit ?? ACTIVITY_PAGE_SIZE;
  const rows = await db
    .select()
    .from(activityLog)
    .where(
      and(
        eq(activityLog.orgId, orgId),
        opts.area ? eq(activityLog.area, opts.area) : undefined,
        opts.before
          ? sql`(${activityLog.createdAt}, ${activityLog.id}) < (select ${activityLog.createdAt}, ${activityLog.id} from ${activityLog} where ${activityLog.id} = ${opts.before})`
          : undefined,
      ),
    )
    .orderBy(desc(activityLog.createdAt), desc(activityLog.id))
    .limit(limit + 1);
  return { rows: rows.slice(0, limit), more: rows.length > limit };
}

/** Everything logged about one record, newest first. */
export function subjectHistory(db: Db, orgId: string, subjectId: string) {
  return db
    .select()
    .from(activityLog)
    .where(and(eq(activityLog.orgId, orgId), eq(activityLog.subjectId, subjectId)))
    .orderBy(desc(activityLog.createdAt), desc(activityLog.id));
}

const SUBJECT_TABLES = {
  registration: registrations,
  particulars: particularChanges,
  ropa: processingActivities,
  dpia: dpias,
  breach: breaches,
  request: subjectRequests,
  complaint: complaints,
  internal_complaint: internalComplaints,
  processor: processors,
  training: trainingSessions,
  consent: consentRecords,
  disposal: disposals,
  policy: policies,
  lia: interestAssessments,
  transfer: transfers,
  sharing: sharingRecords,
} as const;

const SUBJECT_PATHS: Record<keyof typeof SUBJECT_TABLES, string> = {
  registration: "/registrations",
  particulars: "/registrations/changes",
  ropa: "/ropa",
  dpia: "/dpia",
  breach: "/breaches",
  request: "/requests",
  complaint: "/complaints",
  internal_complaint: "/internal-complaints",
  processor: "/processors",
  training: "/training",
  consent: "/consents",
  disposal: "/disposals",
  policy: "/policies",
  lia: "/lia",
  transfer: "/transfers",
  sharing: "/sharing",
};

/**
 * Links for the entries whose record still exists, keyed by entry id.
 * Entries about deleted records, the team, settings and billing get none.
 */
export async function subjectLinks(db: Db, orgId: string, rows: ActivityRow[]): Promise<Map<string, string>> {
  const links = new Map<string, string>();
  await Promise.all(
    (Object.keys(SUBJECT_TABLES) as (keyof typeof SUBJECT_TABLES)[]).map(async (area) => {
      const ids = [...new Set(rows.filter((r) => r.area === area && r.subjectId).map((r) => r.subjectId!))];
      if (ids.length === 0) return;
      const table = SUBJECT_TABLES[area];
      const live = new Set(
        (await db.select({ id: table.id }).from(table).where(and(eq(table.orgId, orgId), inArray(table.id, ids)))).map((r) => r.id),
      );
      for (const r of rows) {
        if (r.area === area && r.subjectId && live.has(r.subjectId)) links.set(r.id, `${SUBJECT_PATHS[area]}/${r.subjectId}`);
      }
    }),
  );
  return links;
}
