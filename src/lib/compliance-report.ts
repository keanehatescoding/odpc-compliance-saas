import { AI_PROVISION, AI_RISKS, aiDpiaReviewTooLate, aiUseFinding, aiUseIssues } from "./ai-use";
import { AUTOMATED_DECISION_GROUNDS, AUTOMATED_DECISION_PROVISION, automatedDecisionFinding, automatedDecisionIssues } from "./automated-decision";
import { CHECK_LISTED_DATA, listedDataUnchecked, notificationDeadline, notificationRequired, notifiedLate, outstandingTasks, type BreachLike } from "./breach";
import {
  awaitsResponse,
  COMPLAINT_STATUS_LABEL,
  complaintStatus,
  daysToAct,
  kindInfo as complaintKindInfo,
  respondedLate as complaintRespondedLate,
  type ComplaintLike,
} from "./complaint";
import { addMonths, formatDate, formatDateTime, todayInKenya } from "./dates";
import { DIRECT_MARKETING_PROVISION, directMarketingFinding, directMarketingIssues, MARKETING_GROUNDS } from "./direct-marketing";
import {
  HEALTH_DATA_CONDITIONS,
  involvesHealthData,
  SENSITIVE_DATA_GROUNDS,
  SENSITIVE_DATA_PROVISION,
  sensitiveDataFinding,
  sensitiveDataIssues,
} from "./sensitive-data";
import { CHILDREN_DATA_PROVISION, childrenDataFinding, childrenDataIssues, describeParentalConsent } from "./children-data";
import {
  DATA_LOCALISATION_PROVISION,
  dataLocalisationFinding,
  dataLocalisationIssues,
  describeKenyaDataPurpose,
  describeKenyaHosting,
  processorsByActivity,
} from "./data-localisation";
import {
  describeIndirectCollectionGrounds,
  INDIRECT_COLLECTION_PROVISION,
  indirectCollectionFinding,
  indirectCollectionIssues,
} from "./indirect-collection";
import { LAWFUL_BASES, REGISTRATION_ROLES, type LawfulBasis, type RegistrationRole } from "./dpa";
import { DPO_PROVISION, DPO_TYPE_FORM, type DpoType, dpoFinding, dpoIssues, type DpoLike } from "./dpo";
import {
  DPIA_STATUS_LABEL,
  dpiaStatus,
  highestLevel,
  odpcReview,
  odpcReviewSummary,
  residualLevel,
  reviewDatePassed,
  RISK_LEVEL_LABEL,
  type DpiaLike,
  type OdpcReviewLike,
  type RiskLevel,
} from "./dpia";
import {
  activitiesWithoutConsent,
  asksForConsent,
  CONSENT_METHODS,
  CONSENT_STATUS_LABEL,
  consentStatus,
  reliesOnConsent,
  type ConsentLike,
  type ConsentMethod,
} from "./consent";
import {
  activitiesWithoutAssessment,
  LIA_OUTCOMES,
  LIA_STATUS_LABEL,
  liaStatus,
  reliesOnLegitimateInterests,
  stillReliedOn,
  type LiaLike,
  type LiaOutcome,
} from "./lia";
import {
  INTERNAL_COMPLAINT_KIND_SHORT,
  INTERNAL_COMPLAINT_STATUS_LABEL,
  internalComplaintGaps,
  internalComplaintStatus,
  type InternalComplaintKind,
  type InternalComplaintLike,
} from "./internal-complaint";
import { controlled, noticeAudiences } from "./privacy-notice";
import { PROCESSOR_STATUS_LABEL, processorStatus, type SubProcessorLike } from "./processor";
import { needsAgreement, needsRequest, SHARING_DIRECTIONS, SHARING_FREQUENCY_SHORT, SHARING_STATUS_LABEL, sharingTransferGap, shownSharingStatus, type SharingDirection, type SharingFrequency, type SharingLike } from "./sharing";
import {
  activitiesWithoutTransfer,
  recipientsWithoutTransfer,
  needsSubjectConsent,
  shownTransferStatus,
  TRANSFER_BASES,
  TRANSFER_STATUS_LABEL,
  transferStatus,
  type TransferBasis,
  type TransferLike,
} from "./transfer";
import { notifiedLate as particularsNotifiedLate, notifyBy, roleLabel, type ParticularChangeLike, type RegisteredRole } from "./particulars";
import { savedCheck, type CheckedOrg } from "./saved-registration-check";
import { daysUntilExpiry, registrationStatus, STATUS_LABEL, type RegistrationLike } from "./registration";
import { dpiaRecommended, type ActivityInput } from "./ropa";
import {
  authorityUnrecorded,
  daysToRespond,
  formatDaysLeft,
  isOpen,
  isRestriction,
  kindInfo,
  liftedUntold,
  liftToldLate,
  REQUEST_KIND_KEYS,
  requestStatus,
  respondedLate,
  restrictionInForce,
  thirdPartiesOutstanding,
  type RestrictionLike,
  type ThirdPartyLike,
} from "./subject-request";
import {
  DISPOSAL_STATUS_LABEL,
  disposalStatus,
  isCheck,
  methodLabel,
  reasonLabel,
  latestByActivity,
  latestRoundByActivity,
  type DisposalLike,
} from "./disposal";
import { POLICY_KINDS, POLICY_STATUS_LABEL, policyStatus, POLICY_TOPIC_KEYS, publicationIssue, uncoveredTopics, type PolicyKind, type PolicyLike } from "./policy";
import { describeRetention, hasRetentionSchedule, retentionRoundsDue } from "./retention";
import { refreshedIds, TRAINING_STATUS_LABEL, trainingStatus, type TrainingLike } from "./training";

/**
 * Where an organisation stands, area by area, written from the records it
 * keeps: something to hand a board, an auditor or an ODPC inspector. Each
 * section gives the figures, the records behind them and what is still open.
 *
 * It reports what has been recorded and never says the organisation complies.
 * It names no data subject: requests are counted by type, not listed by
 * requester, because the report is meant to leave the building.
 */

/** Breaches, requests, disposals and training are reported over this many months up to the day of the report. */
export const REPORT_PERIOD_MONTHS = 12;

export interface ReportOrg extends DpoLike, CheckedOrg {
  privacyContact: string | null;
  privacyEmail: string | null;
  privacyPhone: string | null;
  address: string | null;
}

export interface ReportRegistration extends RegistrationLike {
  role: string;
  certificateNumber: string | null;
}

export interface ReportParticularChange extends ParticularChangeLike {
  role: RegisteredRole | null;
  description: string;
}

export type ReportActivity = ActivityInput & { id: string; createdAt: Date; updatedAt: Date };

export interface ReportDpia extends DpiaLike, OdpcReviewLike {
  id: string;
  title: string;
  activityId: string | null;
  reviewedOn: string | null;
}

export interface ReportDpiaRisk {
  dpiaId: string;
  residualLikelihood: string;
  residualSeverity: string;
}

export interface ReportBreach extends BreachLike {
  title: string;
}

export interface ReportProcessor {
  id: string;
  name: string;
  service: string;
  location: string;
  outsideKenya: boolean;
  guarantees: string;
  contractSignedOn: string | null;
  contractReviewOn: string | null;
}

export interface ReportComplaint extends ComplaintLike {
  reference: string;
}

export interface ReportInternalComplaint extends InternalComplaintLike {
  kind: string;
  activityId: string | null;
}

export interface ReportTraining extends TrainingLike {
  title: string;
  heldOn: string;
  audience: string;
  attendeeCount: number | null;
  evidence: string;
}

export interface ReportConsent extends ConsentLike {
  id: string;
  name: string;
  activityId: string | null;
  method: string;
  parental: boolean;
  guardianCheck: string;
  conditional: boolean;
}

export interface ReportAssessment extends LiaLike {
  id: string;
  name: string;
  activityId: string | null;
  safeguards: string;
  objection: string;
  decidedBy: string;
  decidedOn: string | null;
}

export interface ReportTransfer extends TransferLike {
  id: string;
  recipient: string;
  activityId: string | null;
  dataSent: string;
  subjectConsent: string;
  evidence: string;
  onwardTerms: string;
  impactAssessedOn: string | null;
}

export interface ReportSharing extends SharingLike {
  id: string;
  recipient: string;
  activityId: string | null;
  direction: string;
  outsideKenya: boolean;
  requestRef: string;
  agreementRef: string;
}

export interface ReportDisposal extends DisposalLike {
  method: string;
  reason: string;
  recordCount: number | null;
  evidence: string;
}

export interface ReportPolicy extends PolicyLike {
  id: string;
  title: string;
  kind: string;
  owner: string;
  location: string;
  publishedOn: string | null;
  topics: string[];
}

export interface ReportInput {
  org: ReportOrg;
  registrations: ReportRegistration[];
  particularChanges: ReportParticularChange[];
  activities: ReportActivity[];
  dpias: ReportDpia[];
  dpiaRisks: ReportDpiaRisk[];
  breaches: ReportBreach[];
  requests: (ThirdPartyLike & RestrictionLike & { representative: string; representativeAuthority: string })[];
  complaints: ReportComplaint[];
  internalComplaints: ReportInternalComplaint[];
  processors: ReportProcessor[];
  processorLinks: { processorId: string; activityId: string }[];
  subProcessors: (SubProcessorLike & { processorId: string })[];
  training: ReportTraining[];
  consents: ReportConsent[];
  assessments: ReportAssessment[];
  transfers: ReportTransfer[];
  sharing: ReportSharing[];
  disposals: ReportDisposal[];
  policies: ReportPolicy[];
  now: Date;
}

export type ReportSectionKey = "registration" | "ropa" | "notice" | "dpo" | "consent" | "lia" | "dpia" | "sensitive" | "indirect" | "children" | "kenya" | "automated" | "ai" | "marketing" | "breach" | "request" | "internal" | "complaint" | "processor" | "sharing" | "transfer" | "disposal" | "training" | "policy";

export interface ReportSection {
  key: ReportSectionKey;
  heading: string;
  /** The provision the section answers to. */
  basis: string;
  /** Where in the app the records are kept. */
  href: string;
  facts: { label: string; value: string }[];
  table?: { columns: string[]; rows: string[][] };
  /** What the records show is missing, late or due. Empty when nothing is. */
  open: string[];
}

export interface ComplianceReport {
  preparedOn: string;
  /** First day of the period breaches, requests, disposals and training are counted over. */
  periodFrom: string;
  sections: ReportSection[];
  openCount: number;
}

const names = (items: { name: string }[]) => items.map((i) => i.name).join(", ");
const titles = (items: { title: string }[]) => items.map((i) => i.title).join(", ");
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const count = (n: number) => String(n);
const days = (n: number) => plural(Math.abs(n), "day");

function registrationSection(input: ReportInput, today: string): ReportSection {
  const open: string[] = [];
  const check = savedCheck(input.org, today);
  const rows = input.registrations.map((r) => {
    const role = REGISTRATION_ROLES[r.role as RegistrationRole];
    const status = registrationStatus(r, today);
    const left = daysUntilExpiry(r, today);
    if (status === "expired") {
      open.push(`The ${role.toLowerCase()} certificate expired on ${formatDate(r.expiresOn)}, ${days(left!)} ago, and no renewal application is recorded.`);
    } else if (status === "expiring_soon" || status === "renewal_due") {
      open.push(`The ${role.toLowerCase()} certificate expires on ${formatDate(r.expiresOn)}, in ${days(left!)}, and no renewal application is recorded.`);
    } else if (status === "not_started" && !check?.exempt) {
      open.push(`No application for registration as a ${role.toLowerCase()} is recorded.`);
    }
    return [role, r.certificateNumber || "—", formatDate(r.issuedOn), formatDate(r.expiresOn), STATUS_LABEL[status]];
  });

  if (input.registrations.length === 0) {
    const found = check?.result.outcome === "required" ? "says one is required" : "says the ODPC expects one";
    if (!check) open.push("No ODPC registration is recorded.");
    else if (check.result.outcome !== "exempt") open.push(`No ODPC registration is recorded, and the registration check saved on ${formatDate(check.checkedOn)} ${found}.`);
    else if (check.outOfDate) open.push(`No ODPC registration is recorded, and the registration check that found it exempt, saved on ${formatDate(check.checkedOn)}, is over a year old.`);
  } else if (!check?.exempt) {
    // The RoPA says which roles the organisation plays, so a role with no registration at all shows up here.
    for (const role of ["controller", "processor"] as const) {
      if (input.registrations.some((r) => r.role === role)) continue;
      const acting = input.activities.filter((a) => a.role === role);
      if (acting.length > 0) {
        open.push(
          `The RoPA records ${plural(acting.length, "activity", "activities")} carried out as a ${REGISTRATION_ROLES[role].toLowerCase()}, but no ${REGISTRATION_ROLES[role].toLowerCase()} registration is recorded.`,
        );
      }
    }
  }

  const facts: ReportSection["facts"] = [];
  if (check) {
    const answer = { required: "Required", odpc_expects: "The ODPC expects it", exempt: "Probably exempt" }[check.result.outcome];
    facts.push({ label: "Whether it has to register", value: `${answer}, by the check saved on ${formatDate(check.checkedOn)}${check.outOfDate ? ". It's over a year old, so a new check is needed" : ""}` });
  }
  // Regulation 15 of the Registration Regulations: 14 days to tell the Data Commissioner of a change.
  const changes = input.particularChanges;
  if (changes.length > 0) {
    const late = changes.filter(particularsNotifiedLate).length;
    facts.push({
      label: "Changes to registered particulars logged",
      value: `${count(changes.length)}${late > 0 ? `, ${late} notified to the ODPC after the 14 days` : ""}`,
    });
  }
  // Named by registration and date. The free-text description stays out, since it may name people.
  // Changes to the same registration on the same day share a deadline, so they're one item, counted,
  // rather than identical lines the reader can't tell apart.
  const unnotified = new Map<string, { c: ReportParticularChange; n: number }>();
  for (const c of changes.filter((c) => !c.notifiedOn)) {
    const key = `${c.changedOn} ${c.role}`;
    const same = unnotified.get(key);
    if (same) same.n++;
    else unnotified.set(key, { c, n: 1 });
  }
  const byDate = [...unnotified.values()].sort(
    (a, b) => a.c.changedOn.localeCompare(b.c.changedOn) || (a.c.role ?? "").localeCompare(b.c.role ?? ""),
  );
  for (const { c, n } of byDate) {
    const due = notifyBy(c);
    const what = `The ${n === 1 ? "change" : `${n} changes`} on ${formatDate(c.changedOn)} to the particulars of ${roleLabel(c.role)}`;
    open.push(
      due < today
        ? `${what} ${n === 1 ? "hasn't" : "haven't"} been notified to the ODPC. ${n === 1 ? "It was" : "They were"} due by ${formatDate(due)}.`
        : `${what} must be notified to the ODPC by ${formatDate(due)}.`,
    );
  }

  return {
    key: "registration",
    heading: "ODPC registration",
    basis: "Data Protection Act, 2019, ss.18–19; Registration Regulations, 2021, regs. 13 and 15",
    href: "/registrations",
    facts,
    table: rows.length > 0 ? { columns: ["Registered as", "Certificate no.", "Issued", "Expires", "Status"], rows } : undefined,
    open,
  };
}

function ropaSection(input: ReportInput): ReportSection {
  const { activities } = input;
  const open: string[] = [];
  const facts: ReportSection["facts"] = [{ label: "Processing activities recorded", value: count(activities.length) }];

  if (activities.length === 0) {
    open.push("No processing activities are recorded.");
  } else {
    const unconfirmed = activities.filter((a) => a.role === null);
    const roles = [
      `${activities.filter((a) => a.role === "controller").length} as controller`,
      `${activities.filter((a) => a.role === "processor").length} as processor`,
      ...(unconfirmed.length > 0 ? [`${unconfirmed.length} not yet said`] : []),
    ];
    const bases = (Object.keys(LAWFUL_BASES) as LawfulBasis[])
      .map((b) => ({ label: LAWFUL_BASES[b], n: activities.filter((a) => a.lawfulBasis === b).length }))
      .filter((b) => b.n > 0)
      .map((b) => `${b.label} (${b.n})`);
    const lastChanged = activities.reduce((latest, a) => (a.updatedAt > latest ? a.updatedAt : latest), activities[0].updatedAt);
    facts.push(
      { label: "Role", value: roles.join(", ") },
      { label: "Lawful bases relied on", value: bases.join("; ") },
      { label: "Involving sensitive personal data", value: count(activities.filter((a) => a.sensitiveCategories.length > 0).length) },
      { label: "Involving children's data", value: count(activities.filter((a) => a.involvesChildren).length) },
      { label: "Transferring data outside Kenya", value: count(activities.filter((a) => a.crossBorder).length) },
      { label: "Last changed", value: formatDate(todayInKenya(lastChanged)) },
    );

    if (unconfirmed.length > 0) open.push(`Whether the organisation is the controller or a processor isn't recorded for: ${names(unconfirmed)}.`);
    const unprotected = activities.filter((a) => !a.securityMeasures);
    if (unprotected.length > 0) open.push(`No security measures are recorded for: ${names(unprotected)}.`);
    const unsafeguarded = activities.filter((a) => a.crossBorder && !a.transferSafeguards);
    if (unsafeguarded.length > 0) open.push(`No safeguards are recorded for the transfer outside Kenya in: ${names(unsafeguarded)}.`);
  }

  return {
    key: "ropa",
    heading: "Record of processing activities",
    basis: "Data Protection Act, 2019, ss.25 and 30",
    href: "/ropa",
    facts,
    open,
  };
}

function noticeSection(input: ReportInput): ReportSection {
  const { org } = input;
  const covered = controlled(input.activities);
  const audiences = noticeAudiences(covered);
  const contact = [org.privacyContact, org.privacyEmail, org.privacyPhone].filter(Boolean).join(", ");
  const open: string[] = [];
  if (!org.privacyEmail && !org.privacyPhone) open.push("No email address or phone number is recorded for people to contact about their data.");
  if (!org.address) open.push("No physical or postal address is recorded for the privacy notice.");

  return {
    key: "notice",
    heading: "Privacy notice",
    basis: "Data Protection Act, 2019, s.29",
    href: "/ropa/notice",
    facts: [
      { label: "Contact for data protection", value: contact || "Not recorded" },
      { label: "Address", value: org.address || "Not recorded" },
      { label: "Activities the notice describes", value: count(covered.length) },
      ...(audiences.length > 0 ? [{ label: "Written for", value: audiences.join(", ") }] : []),
    ],
    open,
  };
}

/** Whether a data protection officer is designated, who and how to reach them, when they were reported, and what s.24 still needs. */
function dpoSection(input: ReportInput): ReportSection {
  const { org } = input;
  const designated = org.dpoDesignated === null ? "Not recorded" : org.dpoDesignated ? "Yes" : "No";
  const facts: ReportSection["facts"] = [{ label: "Data protection officer designated", value: designated }];
  if (org.dpoDesignated) {
    const contact = [org.dpoEmail, org.dpoPhone].filter(Boolean).join(", ");
    facts.push(
      { label: "Data protection officer", value: org.dpoName || "Not recorded" },
      { label: "Job title", value: org.dpoJobTitle || "Not recorded" },
      { label: "Internal, external or shared", value: org.dpoType ? DPO_TYPE_FORM[org.dpoType as DpoType] : "Not recorded" },
      { label: "Contact details", value: contact || "Not recorded" },
      { label: "Appointed", value: formatDate(org.dpoAppointedOn) },
      { label: "Details sent to the Data Commissioner", value: org.dpoNotifiedOn ? formatDate(org.dpoNotifiedOn) : "Not recorded" },
    );
  }
  return {
    key: "dpo",
    heading: "Data protection officer",
    basis: DPO_PROVISION,
    href: "/settings#dpo",
    facts,
    open: dpoIssues(org).map(dpoFinding),
  };
}

function dpiaSection(input: ReportInput, today: string): ReportSection {
  const { dpias } = input;
  const open: string[] = [];
  const activityName = new Map(input.activities.map((a) => [a.id, a.name]));
  const residual = new Map<string, RiskLevel[]>();
  for (const r of input.dpiaRisks) {
    const levels = residual.get(r.dpiaId);
    if (levels) levels.push(residualLevel(r));
    else residual.set(r.dpiaId, [residualLevel(r)]);
  }

  const statusOf = new Map(dpias.map((d) => [d.id, dpiaStatus(d, today)]));
  const byActivity = new Map(dpias.filter((d) => d.activityId).map((d) => [d.activityId!, d]));
  const flagged = input.activities.filter(dpiaRecommended);
  const unassessed = flagged.filter((a) => !byActivity.has(a.id));
  const signedOff = flagged.filter((a) => {
    const d = byActivity.get(a.id);
    return d !== undefined && statusOf.get(d.id) !== "draft";
  });

  if (unassessed.length > 0) open.push(`Screening flags these activities as likely to be high risk, and no impact assessment has been started: ${names(unassessed)}.`);
  const drafts = dpias.filter((d) => statusOf.get(d.id) === "draft");
  if (drafts.length > 0) open.push(`Not yet approved: ${titles(drafts)}.`);
  for (const d of dpias) {
    if (reviewDatePassed(d, today)) open.push(`${d.title} was due for review on ${formatDate(d.reviewOn)}.`);
    if (d.approvedOn && d.newRiskFactors.length > 0)
      open.push(`${d.title} was approved, but nobody has confirmed it covers its activity's new risk factors: ${d.newRiskFactors.join("; ")}.`);
  }

  const rows = dpias.map((d) => {
    const level = highestLevel(residual.get(d.id) ?? []);
    const review = odpcReview(d, today);
    return [
      d.title,
      d.activityId ? (activityName.get(d.activityId) ?? "—") : "Planned processing",
      DPIA_STATUS_LABEL[statusOf.get(d.id)!],
      formatDate(d.approvedOn),
      formatDate(d.reviewedOn),
      formatDate(d.reviewOn),
      level ? RISK_LEVEL_LABEL[level] : "No risks recorded",
      review ? `Sent ${formatDate(d.odpcConsultedOn)}. ${odpcReviewSummary(review)}` : "—",
    ];
  });

  return {
    key: "dpia",
    heading: "Data protection impact assessments",
    basis: "Data Protection Act, 2019, s.31; Data Protection (General) Regulations, 2021, regs. 49, 51 and 52",
    href: "/dpia",
    facts: [
      { label: "Activities flagged by screening", value: count(flagged.length) },
      { label: "Of those, with an approved assessment", value: count(signedOff.length) },
      { label: "Assessments on record", value: count(dpias.length) },
    ],
    table:
      rows.length > 0
        ? { columns: ["Assessment", "Covers", "Status", "Approved", "Last reviewed", "Next review", "Highest risk after measures", "Sent to the ODPC"], rows }
        : undefined,
    open,
  };
}

/** Activities that involve sensitive personal data, and what ss.44-46 and reg. 32(i) still need. */
function sensitiveSection(input: ReportInput): ReportSection {
  const sensitive = input.activities.filter((a) => a.sensitiveCategories.length > 0);
  const open: string[] = [];
  const recorded = (v: string) => (v.trim() ? "Yes" : "No");
  const rows = sensitive.map((a) => {
    const issues = sensitiveDataIssues(a);
    if (issues.length > 0) open.push(sensitiveDataFinding(a, issues));
    return [
      a.name,
      a.sensitiveCategories.join(", "),
      a.sensitiveDataGround ? SENSITIVE_DATA_GROUNDS[a.sensitiveDataGround] : a.role === "processor" ? "For the controller to say" : "Not recorded",
      recorded(a.sensitiveDataBasis),
      involvesHealthData(a) ? (a.healthDataCondition ? HEALTH_DATA_CONDITIONS[a.healthDataCondition] : "Not recorded") : "No health data",
      recorded(a.sensitiveDataSafeguards),
    ];
  });
  return {
    key: "sensitive",
    heading: "Sensitive personal data",
    basis: SENSITIVE_DATA_PROVISION,
    href: "/ropa?filter=sensitive",
    facts: [
      { label: "Activities involving sensitive personal data", value: count(sensitive.length) },
      { label: "Of those, involving health data", value: count(sensitive.filter(involvesHealthData).length) },
      { label: "Of those, fully recorded", value: count(sensitive.length - open.length) },
    ],
    table:
      rows.length > 0
        ? { columns: ["Activity", "Categories", "Allowed because", "What it rests on", "Health data handled", "Safeguards"], rows }
        : undefined,
    open,
  };
}

/** Activities that collect data from someone other than the person it's about, and what s.28 and reg. 6 still need. */
function indirectSection(input: ReportInput): ReportSection {
  const indirect = input.activities.filter((a) => a.indirectCollection);
  const open: string[] = [];
  const rows = indirect.map((a) => {
    const issues = indirectCollectionIssues(a);
    if (issues.length > 0) open.push(indirectCollectionFinding(a, issues));
    const grounds = describeIndirectCollectionGrounds(a.indirectCollectionGrounds);
    return [
      a.name,
      a.indirectSources.trim() || "Not recorded",
      grounds.length > 0 ? grounds.join("; ") : a.role === "processor" ? "For the controller to say" : "Not recorded",
      a.indirectCollectionNotice.trim() || "Not recorded",
    ];
  });
  return {
    key: "indirect",
    heading: "Data collected from others",
    basis: INDIRECT_COLLECTION_PROVISION,
    href: "/ropa?filter=indirect",
    facts: [
      { label: "Activities collecting data from someone other than the person", value: count(indirect.length) },
      { label: "Of those, fully recorded", value: count(indirect.length - open.length) },
    ],
    table: rows.length > 0 ? { columns: ["Activity", "Where it comes from", "Allowed because", "How people are told"], rows } : undefined,
    open,
  };
}

/** Activities that involve children's data, and what s.33 and reg. 13(2) still need. */
function childrenSection(input: ReportInput): ReportSection {
  const children = input.activities.filter((a) => a.involvesChildren);
  const open: string[] = [];
  const rows = children.map((a) => {
    const issues = childrenDataIssues(a);
    if (issues.length > 0) open.push(childrenDataFinding(a, issues));
    return [a.name, a.childAgeCheck.trim() || "Not recorded", describeParentalConsent(a), a.childSafeguards.trim() || "Not recorded"];
  });
  return {
    key: "children",
    heading: "Children's data",
    basis: CHILDREN_DATA_PROVISION,
    href: "/ropa?filter=children",
    facts: [
      { label: "Activities involving children's data", value: count(children.length) },
      { label: "Of those, fully recorded", value: count(children.length - open.length) },
    ],
    table: rows.length > 0 ? { columns: ["Activity", "How a child's data is told apart", "How a parent consents", "How children are protected"], rows } : undefined,
    open,
  };
}

/** Activities whose data reg. 26 says has to be kept in Kenya, and what the record still needs. */
function kenyaSection(input: ReportInput): ReportSection {
  const kept = input.activities.filter((a) => a.kenyaDataPurpose !== null);
  const processorsOf = processorsByActivity(input.processors, input.processorLinks, input.subProcessors);
  const open: string[] = [];
  const rows = kept.map((a) => {
    const processors = processorsOf(a.id);
    const issues = dataLocalisationIssues(a, processors);
    if (issues.length > 0) open.push(dataLocalisationFinding(a, issues, processors));
    return [a.name, describeKenyaDataPurpose(a), describeKenyaHosting(a), a.kenyaDataCentre.trim() || "Not recorded"];
  });
  return {
    key: "kenya",
    heading: "Data kept in Kenya",
    basis: DATA_LOCALISATION_PROVISION,
    href: "/ropa?filter=kenya",
    facts: [
      { label: "Activities whose data has to be kept in Kenya", value: count(kept.length) },
      { label: "Of those, fully recorded", value: count(kept.length - open.length) },
    ],
    table: rows.length > 0 ? { columns: ["Activity", "Purpose (reg. 26(2))", "How it's kept in Kenya", "Data centre in Kenya"], rows } : undefined,
    open,
  };
}

/** Activities that take decisions about people by automated means alone, and what s.35 and reg. 22 still need. */
function automatedSection(input: ReportInput): ReportSection {
  const deciding = input.activities.filter((a) => a.automatedDecisions);
  const open: string[] = [];
  const recorded = (v: string) => (v.trim() ? "Yes" : "No");
  const rows = deciding.map((a) => {
    const issues = automatedDecisionIssues(a);
    if (issues.length > 0) open.push(automatedDecisionFinding(a, issues));
    return [
      a.name,
      a.automatedDecisionGround ? AUTOMATED_DECISION_GROUNDS[a.automatedDecisionGround] : "Not recorded",
      recorded(a.automatedDecisionLogic),
      recorded(a.automatedDecisionReview),
      recorded(a.automatedDecisionChecks),
    ];
  });
  return {
    key: "automated",
    heading: "Automated decisions",
    basis: AUTOMATED_DECISION_PROVISION,
    href: "/ropa?filter=automated",
    facts: [
      { label: "Activities taking decisions by automated means alone", value: count(deciding.length) },
      { label: "Of those, fully recorded", value: count(deciding.length - open.length) },
    ],
    table:
      rows.length > 0
        ? { columns: ["Activity", "Allowed because", "Logic described", "How to ask for a person", "Checks for errors and bias"], rows }
        : undefined,
    open,
  };
}

/** Activities that use AI, and what the ODPC's guidance still asks for. */
function aiSection(input: ReportInput, today: string): ReportSection {
  const using = input.activities.filter((a) => a.usesAi);
  const open: string[] = [];
  const rows = using.map((a) => {
    const issues = aiUseIssues(a, today);
    if (issues.length > 0) open.push(aiUseFinding(a, issues));
    return [
      a.name,
      a.aiSystem.trim() || "Not recorded",
      a.aiRisk ? AI_RISKS[a.aiRisk] : "Not decided",
      a.aiTrainingData.trim() || "Not recorded",
      a.aiReviewer.trim() || "Not recorded",
      a.aiAssessedOn ? formatDate(a.aiAssessedOn) : "Not recorded",
    ];
  });
  const complete = using.length - open.length;
  const late = input.dpias.filter((d) => using.some((a) => a.id === d.activityId && aiDpiaReviewTooLate(a, d)));
  if (late.length > 0) open.push(`Covers high-risk AI, but isn't due for review within a year of its approval or last review: ${titles(late)}.`);
  return {
    key: "ai",
    heading: "Artificial intelligence",
    basis: AI_PROVISION,
    href: "/ropa?filter=ai",
    facts: [
      { label: "Activities that use AI", value: count(using.length) },
      { label: "Of those, high risk", value: count(using.filter((a) => a.aiRisk === "high").length) },
      { label: "Of those using AI, fully recorded", value: count(complete) },
    ],
    table:
      rows.length > 0
        ? { columns: ["Activity", "AI and provider", "Risk", "Where the training data came from", "Who checks the results", "Last assessed"], rows }
        : undefined,
    open,
  };
}

/** Activities that use personal data for direct marketing, and what s.37 and regs. 14-18 still need. */
function marketingSection(input: ReportInput): ReportSection {
  const marketing = input.activities.filter((a) => a.directMarketing);
  const open: string[] = [];
  const recorded = (v: string) => (v.trim() ? "Yes" : "No");
  const rows = marketing.map((a) => {
    const issues = directMarketingIssues(a);
    if (issues.length > 0) open.push(directMarketingFinding(a, issues));
    return [
      a.name,
      a.marketingGround ? MARKETING_GROUNDS[a.marketingGround] : "Not recorded",
      recorded(a.marketingChannels),
      recorded(a.marketingOptOut),
      recorded(a.marketingOptOutRecords),
    ];
  });
  return {
    key: "marketing",
    heading: "Direct marketing",
    basis: DIRECT_MARKETING_PROVISION,
    href: "/ropa?filter=marketing",
    facts: [
      { label: "Activities using personal data for direct marketing", value: count(marketing.length) },
      { label: "Of those, fully recorded", value: count(marketing.length - open.length) },
    ],
    table:
      rows.length > 0
        ? { columns: ["Activity", "Allowed because", "Channels described", "How to opt out", "Where opt-outs are kept"], rows }
        : undefined,
    open,
  };
}

/** What the record says about notifying the ODPC, or the controller. */
function breachNotification(b: ReportBreach, now: Date): string {
  if (b.notifiedAt) return `${formatDateTime(b.notifiedAt)} (${notifiedLate(b) ? "after the deadline" : "on time"})`;
  if (!notificationRequired(b))
    return `Not required: harm assessed as unlikely${b.listedData.length > 0 ? ", although it exposed data listed in the Second Schedule" : ""}`;
  if (b.closedAt) return "Closed without a notification on record";
  const deadline = notificationDeadline(b);
  return now > deadline ? `Overdue since ${formatDateTime(deadline)}` : `Due by ${formatDateTime(deadline)}`;
}

/**
 * What s.43 still asks for on a breach. Closing one in the app doesn't
 * discharge the duty to assess it, notify or tell the people affected, so
 * unlike the dashboard's tasks these don't stop at closure.
 */
function unmetDuties(b: ReportBreach): string[] {
  const tasks = outstandingTasks({ ...b, closedAt: null });
  return listedDataUnchecked(b) ? [...tasks, CHECK_LISTED_DATA] : tasks;
}

function breachSection(input: ReportInput, periodFrom: string): ReportSection {
  const { now } = input;
  const inPeriod = input.breaches.filter((b) => todayInKenya(b.discoveredAt) >= periodFrom);
  const open: string[] = [];
  // A breach from before the period still belongs here while something on it is outstanding.
  const listed = input.breaches.filter((b) => inPeriod.includes(b) || unmetDuties(b).length > 0);
  for (const b of listed) {
    const tasks = unmetDuties(b);
    if (tasks.length === 0) continue;
    const late = notificationRequired(b) && !b.notifiedAt && now > notificationDeadline(b);
    const todo = tasks.map((t) => t.replace(/^./, (c) => c.toLowerCase())).join("; ");
    open.push(`${b.title}: ${b.closedAt ? "closed, but " : ""}still to do: ${todo}${late ? ". The notification deadline has passed" : ""}.`);
  }

  const notifiable = inPeriod.filter(notificationRequired);
  const rows = [...listed]
    .sort((a, b) => b.discoveredAt.getTime() - a.discoveredAt.getTime())
    .map((b) => [
      formatDateTime(b.discoveredAt),
      b.title,
      breachNotification(b, now),
      b.subjectsNotifiedAt ? formatDateTime(b.subjectsNotifiedAt) : "—",
      b.closedAt ? `Closed ${formatDateTime(b.closedAt)}` : "Open",
    ]);

  return {
    key: "breach",
    heading: "Personal data breaches",
    basis: "Data Protection Act, 2019, s.43; Data Protection (General) Regulations, 2021, regs. 37 and 38",
    href: "/breaches",
    facts: [
      { label: "Breaches logged in the period", value: count(inPeriod.length) },
      { label: "Needing notification", value: count(notifiable.length) },
      { label: "Notified within the deadline", value: count(notifiable.filter((b) => b.notifiedAt && !notifiedLate(b)).length) },
      { label: "Notified after the deadline", value: count(notifiable.filter((b) => notifiedLate(b)).length) },
      { label: "Not yet notified", value: count(notifiable.filter((b) => !b.notifiedAt).length) },
    ],
    table: rows.length > 0 ? { columns: ["Became aware", "Breach", "Notification", "People affected told", "State"], rows } : undefined,
    open,
  };
}

const hasDeadline = (kind: string) => kindInfo(kind).days !== null;

function requestSection(input: ReportInput, today: string, periodFrom: string): ReportSection {
  const inPeriod = input.requests.filter((r) => r.receivedOn >= periodFrom);
  const answered = inPeriod.filter((r) => !isOpen(requestStatus(r, today)));
  const open = input.requests
    .filter((r) => requestStatus(r, today) === "overdue")
    .map((r) => {
      const info = kindInfo(r.kind);
      return `${info.short.replace(/^./, (c) => c.toUpperCase())} received ${formatDate(r.receivedOn)}: not answered, ${formatDaysLeft(daysToRespond(r, today)!)} (${info.days} days allowed).`;
    });
  for (const r of input.requests.filter(thirdPartiesOutstanding)) {
    const info = kindInfo(r.kind);
    open.push(
      `${info.short.replace(/^./, (c) => c.toUpperCase())} received ${formatDate(r.receivedOn)}: ${r.outcome === "restricted" ? "data restricted instead" : "done"}, but nothing says whether third parties the data was shared with were told (${info.tellThirdParties!.provision}).`,
    );
  }
  for (const r of input.requests.filter(liftedUntold)) {
    open.push(
      `${kindInfo(r.kind).short.replace(/^./, (c) => c.toUpperCase())} received ${formatDate(r.receivedOn)}: the restriction was lifted on ${formatDate(r.liftedOn)}, but nothing says the person was told first (s.34(2)(b) of the Data Protection Act).`,
    );
  }

  for (const r of input.requests.filter(authorityUnrecorded)) {
    open.push(
      `${kindInfo(r.kind).short.replace(/^./, (c) => c.toUpperCase())} received ${formatDate(r.receivedOn)}: made on someone's behalf, but nothing says what shows they may act for them (s.27 of the Data Protection Act).`,
    );
  }

  const rows = REQUEST_KIND_KEYS.map((kind) => {
    const of = inPeriod.filter((r) => r.kind === kind);
    const done = of.filter((r) => !isOpen(requestStatus(r, today)));
    return { kind, of, done };
  })
    .filter(({ of }) => of.length > 0)
    .map(({ kind, of, done }) => [
      kindInfo(kind).label,
      hasDeadline(kind) ? `${kindInfo(kind).days} days` : "No set time",
      count(of.length),
      hasDeadline(kind) ? count(done.filter((r) => !respondedLate(r)).length) : `${count(done.length)} answered`,
      hasDeadline(kind) ? count(done.filter(respondedLate).length) : "–",
      count(of.length - done.length),
    ]);

  return {
    key: "request",
    heading: "Data subject requests",
    basis: "Data Protection Act, 2019, ss.26, 27, 34, 35 and 40; Data Protection (General) Regulations, 2021, regs. 7–13, 18 and 20",
    href: "/requests",
    facts: [
      { label: "Requests received in the period", value: count(inPeriod.length) },
      { label: "Answered within the time allowed", value: count(answered.filter((r) => hasDeadline(r.kind) && !respondedLate(r)).length) },
      { label: "Answered late", value: count(answered.filter(respondedLate).length) },
      { label: "Answered, with no set time", value: count(answered.filter((r) => !hasDeadline(r.kind)).length) },
      { label: "Restricted instead of corrected or erased", value: count(answered.filter((r) => r.outcome === "restricted").length) },
      { label: "Declined, with reasons", value: count(answered.filter((r) => r.outcome === "declined").length) },
      { label: "Awaiting a response", value: count(inPeriod.length - answered.length) },
      { label: "Restrictions in force, whenever asked for", value: count(input.requests.filter(restrictionInForce).length) },
      { label: "Restrictions lifted before the person was told", value: count(input.requests.filter((r) => isRestriction(r) && liftToldLate(r)).length) },
    ],
    table: rows.length > 0 ? { columns: ["Request", "Time allowed", "Received", "Answered in time", "Answered late", "Open"], rows } : undefined,
    open,
  };
}

function complaintSection(input: ReportInput, today: string, periodFrom: string): ReportSection {
  const withStatus = input.complaints.map((c) => ({ ...c, status: complaintStatus(c, today) }));
  const inPeriod = withStatus.filter((c) => c.receivedOn >= periodFrom);
  const acted = inPeriod.filter((c) => c.respondedOn);
  // Like requests, the complainant is never named here: the report is handed to people outside the team.
  const describe = (c: ReportComplaint) => {
    const what = complaintKindInfo(c.kind).short.replace(/^./, (l) => l.toUpperCase());
    return `${what} received ${formatDate(c.receivedOn)}${c.reference ? ` (ref. ${c.reference})` : ""}`;
  };
  const open = withStatus
    .filter((c) => c.status === "overdue")
    .map((c) => `${describe(c)}: ${complaintKindInfo(c.kind).undone}, ${formatDaysLeft(daysToAct(c, today))}.`);

  // Older ones stay on the list until the ODPC has closed them.
  const rows = withStatus
    .filter((c) => c.receivedOn >= periodFrom || c.status !== "closed")
    .map((c) => [
      formatDate(c.receivedOn),
      complaintKindInfo(c.kind).label,
      c.reference || "—",
      formatDate(c.dueOn),
      c.respondedOn ? `${formatDate(c.respondedOn)}${complaintRespondedLate(c) ? " (late)" : ""}` : "—",
      COMPLAINT_STATUS_LABEL[c.status],
    ]);

  return {
    key: "complaint",
    heading: "ODPC complaints and notices",
    basis:
      "Data Protection Act, 2019, ss.56–58 and 62–63; Data Protection (Complaints Handling Procedure and Enforcement) Regulations, 2021, reg. 11",
    href: "/complaints",
    facts: [
      { label: "Received from the ODPC in the period", value: count(inPeriod.length) },
      { label: "Responded to by the deadline", value: count(acted.filter((c) => !complaintRespondedLate(c)).length) },
      { label: "Responded to late", value: count(acted.filter(complaintRespondedLate).length) },
      { label: "Awaiting your response", value: count(withStatus.filter((c) => awaitsResponse(c.status)).length) },
      { label: "Awaiting the ODPC's decision", value: count(withStatus.filter((c) => c.status === "responded").length) },
    ],
    table: rows.length > 0 ? { columns: ["Received", "From the ODPC", "Reference", "Deadline", "Responded", "Status"], rows } : undefined,
    open,
  };
}

function internalComplaintSection(input: ReportInput, today: string, periodFrom: string): ReportSection {
  const activity = new Map(input.activities.map((a) => [a.id, a.name]));
  const withStatus = input.internalComplaints.map((c) => ({ ...c, status: internalComplaintStatus(c, today) }));
  const inPeriod = withStatus.filter((c) => c.receivedOn >= periodFrom);
  const waiting = withStatus.filter((c) => c.status !== "replied");
  const on = (items: ReportInternalComplaint[]) => items.map((c) => formatDate(c.receivedOn)).join(", ");

  // As with requests, who complained is never given: the report is handed to people outside the team.
  const open: string[] = [];
  const overdue = waiting.filter((c) => c.status === "overdue");
  if (overdue.length > 0) open.push(`The date set for a reply has passed for complaints received on: ${on(overdue)}.`);
  const waitingStill = waiting.filter((c) => c.status === "open");
  if (waitingStill.length > 0) open.push(`No reply is recorded yet for complaints received on: ${on(waitingStill)}.`);
  const unfinished = withStatus.filter((c) => c.status === "replied" && internalComplaintGaps(c).length > 0);
  if (unfinished.length > 0) {
    open.push(`Who dealt with it, what was done, a check that someone could act for another person, or telling them about the Data Commissioner isn't recorded for complaints received on: ${on(unfinished)}.`);
  }

  // Older ones stay on the list until they have been answered.
  const rows = withStatus
    .filter((c) => c.receivedOn >= periodFrom || c.status !== "replied")
    .map((c) => [
      formatDate(c.receivedOn),
      INTERNAL_COMPLAINT_KIND_SHORT[c.kind as InternalComplaintKind] ?? c.kind,
      (c.activityId && activity.get(c.activityId)) || "—",
      formatDate(c.repliedOn),
      INTERNAL_COMPLAINT_STATUS_LABEL[c.status],
    ]);

  return {
    key: "internal",
    heading: "Internal complaints",
    basis: "ODPC Guidance Note for Data Protection Policies, 2026",
    href: "/internal-complaints",
    facts: [
      { label: "Complaints made to the organisation in the period", value: count(inPeriod.length) },
      { label: "Of those, replied to", value: count(inPeriod.filter((c) => c.status === "replied").length) },
      { label: "Waiting for a reply", value: count(waiting.length) },
    ],
    table: rows.length > 0 ? { columns: ["Received", "About", "Activity", "Replied", "Status"], rows } : undefined,
    open,
  };
}

function consentSection(input: ReportInput, today: string): ReportSection {
  const { consents } = input;
  const activity = new Map(input.activities.map((a) => [a.id, a]));
  const relying = input.activities.filter(reliesOnConsent);
  const uncovered = activitiesWithoutConsent(input.activities, consents);
  const statusOf = new Map(consents.map((c) => [c.id, consentStatus(c, today)]));

  const open: string[] = [];
  if (uncovered.length > 0) open.push(`No consent record covers: ${names(uncovered)}.`);
  const unworded = consents.filter((c) => !c.wording);
  if (unworded.length > 0) open.push(`The wording people agree to isn't recorded for: ${names(unworded)}.`);
  const unevidenced = consents.filter((c) => !c.evidence);
  if (unevidenced.length > 0) open.push(`Where the proof of consent is kept isn't recorded for: ${names(unevidenced)}.`);
  const noWayOut = consents.filter((c) => !c.withdrawal);
  if (noWayOut.length > 0) open.push(`How people withdraw isn't recorded for: ${names(noWayOut)}.`);
  for (const c of consents) {
    if (statusOf.get(c.id) === "review_due") open.push(`${c.name} was due for review on ${formatDate(c.reviewOn)}.`);
  }
  const unlinked = consents.filter((c) => !c.activityId || !activity.has(c.activityId));
  if (unlinked.length > 0) open.push(`Not linked to a processing activity: ${names(unlinked)}.`);
  for (const c of consents) {
    const a = c.activityId ? activity.get(c.activityId) : undefined;
    if (!a) continue;
    if (!asksForConsent(a)) {
      open.push(`${c.name} is recorded for ${a.name}, whose lawful basis in the RoPA isn't consent and which doesn't market to people on their consent.`);
    }
    if (a.involvesChildren && !c.parental) {
      open.push(`${a.name} involves children's data, but ${c.name} doesn't record a parent's or guardian's consent.`);
    }
  }
  const unchecked = consents.filter((c) => c.parental && !c.guardianCheck);
  if (unchecked.length > 0) open.push(`How the parent or guardian is verified isn't recorded for: ${names(unchecked)}.`);
  const conditional = consents.filter((c) => c.conditional);
  if (conditional.length > 0) {
    open.push(`A service is refused to people who don't agree, so the consent may not be freely given (s.32(4)), for: ${names(conditional)}.`);
  }

  const rows = consents.map((c) => [
    c.name,
    (c.activityId && activity.get(c.activityId)?.name) || "—",
    CONSENT_METHODS[c.method as ConsentMethod] ?? c.method,
    c.evidence || "—",
    formatDate(c.reviewOn),
    CONSENT_STATUS_LABEL[statusOf.get(c.id)!],
  ]);

  return {
    key: "consent",
    heading: "Consent",
    basis: "Data Protection Act, 2019, ss.32–33",
    href: "/consents",
    facts: [
      { label: "Activities relying on consent", value: count(relying.length) },
      { label: "Of those, with a consent record", value: count(relying.length - uncovered.length) },
      { label: "Consent records", value: count(consents.length) },
      { label: "Given by a parent or guardian", value: count(consents.filter((c) => c.parental).length) },
    ],
    table: rows.length > 0 ? { columns: ["Consent", "Activity", "How it's given", "Proof kept", "Next review", "Status"], rows } : undefined,
    open,
  };
}

function liaSection(input: ReportInput, today: string): ReportSection {
  const { assessments } = input;
  const activity = new Map(input.activities.map((a) => [a.id, a]));
  const relying = input.activities.filter(reliesOnLegitimateInterests);
  const uncovered = activitiesWithoutAssessment(input.activities, assessments);
  const statusOf = new Map(assessments.map((l) => [l.id, liaStatus(l, today)]));
  const decided = assessments.filter((l) => l.outcome !== "pending");

  const open: string[] = [];
  if (uncovered.length > 0) open.push(`No legitimate interest assessment covers: ${names(uncovered)}.`);
  const unfinished = assessments.filter((l) => statusOf.get(l.id) === "incomplete");
  if (unfinished.length > 0) open.push(`Not finished, so they don't yet show the interest justifies the processing: ${names(unfinished)}.`);
  for (const l of assessments) {
    const a = l.activityId ? activity.get(l.activityId) : undefined;
    if (a && stillReliedOn(l, a)) {
      open.push(`${l.name} found that people's rights outweigh the interest, but the RoPA still relies on legitimate interests for ${a.name}.`);
    }
  }
  for (const l of assessments) {
    if (statusOf.get(l.id) === "review_due") open.push(`${l.name} was due for review on ${formatDate(l.reviewOn)}.`);
  }
  const unsigned = decided.filter((l) => !l.decidedBy || !l.decidedOn);
  if (unsigned.length > 0) open.push(`Who made the decision, or when, isn't recorded for: ${names(unsigned)}.`);
  const noObjection = assessments.filter((l) => !l.objection);
  if (noObjection.length > 0) open.push(`How people object (s.36) isn't recorded for: ${names(noObjection)}.`);
  const unlinked = assessments.filter((l) => !l.activityId || !activity.has(l.activityId));
  if (unlinked.length > 0) open.push(`Not linked to a processing activity: ${names(unlinked)}.`);
  for (const l of assessments) {
    const a = l.activityId ? activity.get(l.activityId) : undefined;
    if (!a) continue;
    if (a.lawfulBasis !== "legitimate_interests" && l.outcome !== "overridden") {
      open.push(`${l.name} is recorded for ${a.name}, whose lawful basis in the RoPA isn't legitimate interests.`);
    }
    if (a.involvesChildren && !l.safeguards) {
      open.push(`${a.name} involves children's data, but ${l.name} doesn't record the safeguards that protect them.`);
    }
  }

  const rows = assessments.map((l) => [
    l.name,
    (l.activityId && activity.get(l.activityId)?.name) || "—",
    LIA_OUTCOMES[l.outcome as LiaOutcome] ?? l.outcome,
    l.decidedBy || "—",
    formatDate(l.decidedOn),
    formatDate(l.reviewOn),
    LIA_STATUS_LABEL[statusOf.get(l.id)!],
  ]);

  return {
    key: "lia",
    heading: "Legitimate interests",
    basis: "Data Protection Act, 2019, ss.30(1)(b)(vii) and 36",
    href: "/lia",
    facts: [
      { label: "Activities relying on legitimate interests", value: count(relying.length) },
      { label: "Of those, with an assessment", value: count(relying.length - uncovered.length) },
      { label: "Assessments", value: count(assessments.length) },
      { label: "Found against the processing", value: count(assessments.filter((l) => l.outcome === "overridden").length) },
    ],
    table: rows.length > 0 ? { columns: ["Assessment", "Activity", "Decision", "Decided by", "Decided", "Next review", "Status"], rows } : undefined,
    open,
  };
}

function processorSection(input: ReportInput, today: string): ReportSection {
  const { processors, subProcessors } = input;
  const open: string[] = [];
  const statusOf = new Map(processors.map((p) => [p.id, processorStatus(p, today)]));
  const uncontracted = processors.filter((p) => statusOf.get(p.id) === "no_contract");
  if (uncontracted.length > 0) open.push(`No written contract is recorded with: ${names(uncontracted)}.`);
  for (const p of processors) {
    if (statusOf.get(p.id) === "review_due") open.push(`The contract with ${p.name} was due for review on ${formatDate(p.contractReviewOn)}.`);
  }
  const unchecked = processors.filter((p) => !p.guarantees);
  if (unchecked.length > 0) open.push(`How their security was checked isn't recorded for: ${names(unchecked)}.`);

  const activity = new Map(input.activities.map((a) => [a.id, a]));
  const linkedTo = (processorId: string) =>
    input.processorLinks
      .filter((l) => l.processorId === processorId)
      .map((l) => activity.get(l.activityId))
      .filter((a) => a !== undefined);
  const untransferredFor = (processorId: string) => linkedTo(processorId).filter((a) => !a.crossBorder);
  for (const p of processors.filter((x) => x.outsideKenya)) {
    const untransferred = untransferredFor(p.id);
    if (untransferred.length > 0) open.push(`${p.name} holds data outside Kenya, but the RoPA records no transfer for: ${names(untransferred)}.`);
  }

  // Regulation 25: the processor needs the controller's authorisation first, and the same particulars in its contract.
  for (const p of processors) {
    const subs = subProcessors.filter((s) => s.processorId === p.id);
    const unauthorised = subs.filter((s) => !s.authorisedOn);
    if (unauthorised.length > 0) open.push(`No authorisation is recorded for ${p.name} to use: ${names(unauthorised)}.`);
    const unconfirmed = subs.filter((s) => !s.sameTerms);
    if (unconfirmed.length > 0) open.push(`Whether the same contract terms apply isn't confirmed for those ${p.name} uses: ${names(unconfirmed)}.`);
    const abroad = subs.filter((s) => s.outsideKenya);
    const untransferred = untransferredFor(p.id);
    // A processor that is abroad itself is already reported for the same activities.
    if (!p.outsideKenya && abroad.length > 0 && untransferred.length > 0) {
      open.push(`${p.name} passes data outside Kenya to ${names(abroad)}, but the RoPA records no transfer for: ${names(untransferred)}.`);
    }
    if (abroad.length > 0 && linkedTo(p.id).length === 0) {
      open.push(`${p.name} passes data outside Kenya to ${names(abroad)}, but no processing activity is linked to it, so the transfer can't be checked.`);
    }
    const unnamed = recipientsWithoutTransfer(subs, linkedTo(p.id), input.transfers);
    if (unnamed.length > 0) open.push(`No transfer record names those outside Kenya that ${p.name} passes data to: ${names(unnamed)}.`);
  }

  const rows = processors.map((p) => [
    p.name,
    p.service,
    p.location || (p.outsideKenya ? "Outside Kenya" : "—"),
    formatDate(p.contractSignedOn),
    formatDate(p.contractReviewOn),
    PROCESSOR_STATUS_LABEL[statusOf.get(p.id)!],
  ]);

  return {
    key: "processor",
    heading: "Processors",
    basis: "Data Protection Act, 2019, s.42; General Regulations, 2021, regs. 24 and 25",
    href: "/processors",
    facts: [
      { label: "Processors on the register", value: count(processors.length) },
      { label: "With a written contract", value: count(processors.length - uncontracted.length) },
      { label: "Holding data outside Kenya", value: count(processors.filter((p) => p.outsideKenya).length) },
      { label: "Sub-processors they use", value: count(subProcessors.length) },
    ],
    table: rows.length > 0 ? { columns: ["Processor", "What they do", "Where", "Contract signed", "Next review", "Status"], rows } : undefined,
    open,
  };
}

function sharingSection(input: ReportInput, today: string): ReportSection {
  const { sharing } = input;
  const activity = new Map(input.activities.map((a) => [a.id, a]));
  const linkedTo = (s: ReportSharing) => (s.activityId ? activity.get(s.activityId) : undefined);
  const statusOf = new Map(sharing.map((s) => [s.id, shownSharingStatus(s, linkedTo(s) ?? null, input.transfers, today)]));
  const withWhom = (items: ReportSharing[]) => items.map((s) => s.recipient).join(", ");

  const open: string[] = [];
  const unagreed = sharing.filter((s) => statusOf.get(s.id) === "no_agreement");
  if (unagreed.length > 0) open.push(`No agreement is recorded for routine sharing with: ${withWhom(unagreed)}.`);
  const unrequested = sharing.filter((s) => needsRequest(s) && !s.requestedOn);
  if (unrequested.length > 0) open.push(`No written request is recorded for one-off sharing with: ${withWhom(unrequested)}.`);
  const undescribed = sharing.filter((s) => !s.dataShared || !s.purpose || (!s.legalDuty && (!s.retention || !s.safeguards)));
  if (undescribed.length > 0) open.push(`What is shared, why, how long it's kept or how it's protected isn't recorded for: ${withWhom(undescribed)}.`);
  const unfiled = sharing.filter((s) => (needsAgreement(s) && s.agreementSignedOn && !s.agreementRef) || (needsRequest(s) && s.requestedOn && !s.requestRef));
  if (unfiled.length > 0) open.push(`Where the agreement or request is kept isn't recorded for: ${withWhom(unfiled)}.`);
  for (const s of sharing) {
    if (statusOf.get(s.id) === "review_due") open.push(`The sharing with ${s.recipient} was due for review on ${formatDate(s.reviewOn)}.`);
  }
  const unlinked = sharing.filter((s) => !linkedTo(s));
  if (unlinked.length > 0) open.push(`Not linked to a processing activity: ${withWhom(unlinked)}.`);
  const untransferred = sharing.filter((s) => sharingTransferGap(s, linkedTo(s) ?? null, input.transfers));
  if (untransferred.length > 0) open.push(`Outside Kenya, but the RoPA or the transfer records don't show data going to: ${withWhom(untransferred)}.`);

  const agreed = sharing.filter(needsAgreement);
  const rows = sharing.map((s) => [
    s.recipient,
    linkedTo(s)?.name ?? "—",
    SHARING_DIRECTIONS[s.direction as SharingDirection] ?? s.direction,
    `${SHARING_FREQUENCY_SHORT[s.frequency as SharingFrequency] ?? s.frequency}${s.legalDuty ? ", required by law" : ""}`,
    formatDate(s.agreementSignedOn),
    formatDate(s.reviewOn),
    SHARING_STATUS_LABEL[statusOf.get(s.id)!],
  ]);

  return {
    key: "sharing",
    heading: "Data sharing",
    basis: "General Regulations, 2021, reg. 21",
    href: "/sharing",
    facts: [
      { label: "Data sharing on record", value: count(sharing.length) },
      { label: "Routine sharing that needs an agreement", value: count(agreed.length) },
      { label: "Of those, with one", value: count(agreed.length - unagreed.length) },
      { label: "Recorded as required by law", value: count(sharing.filter((s) => s.legalDuty).length) },
    ],
    table: rows.length > 0 ? { columns: ["Organisation", "Activity", "Direction", "How often", "Agreement signed", "Next review", "Status"], rows } : undefined,
    open,
  };
}

function transferSection(input: ReportInput, today: string): ReportSection {
  const { transfers } = input;
  const activity = new Map(input.activities.map((a) => [a.id, a]));
  const sending = input.activities.filter((a) => a.crossBorder);
  const uncovered = activitiesWithoutTransfer(input.activities, transfers);
  const statusOf = new Map(transfers.map((t) => [t.id, shownTransferStatus(t, (t.activityId && activity.get(t.activityId)) || null, today)]));
  const to = (items: ReportTransfer[]) => items.map((t) => t.recipient).join(", ");

  const open: string[] = [];
  if (uncovered.length > 0) open.push(`No transfer record says what sending data outside Kenya relies on for: ${names(uncovered)}.`);
  const unfinished = transfers.filter((t) => transferStatus(t, today) === "incomplete");
  if (unfinished.length > 0) open.push(`Not finished, so they don't yet show what the transfer relies on: ${to(unfinished)}.`);
  for (const t of transfers) {
    if (transferStatus(t, today) === "review_due") open.push(`The transfer to ${t.recipient} was due for review on ${formatDate(t.reviewOn)}.`);
  }
  for (const t of transfers) {
    const a = t.activityId ? activity.get(t.activityId) : undefined;
    if (a && needsSubjectConsent(t, a)) {
      open.push(`${a.name} involves sensitive personal data, but the transfer to ${t.recipient} doesn't record people's consent (s.49).`);
    }
  }
  const unproven = transfers.filter((t) => t.basis !== "pending" && !t.evidence);
  if (unproven.length > 0) open.push(`Where the proof is kept isn't recorded for: ${to(unproven)}.`);
  const undescribed = transfers.filter((t) => !t.dataSent);
  if (undescribed.length > 0) open.push(`What personal data is sent isn't recorded for: ${to(undescribed)}.`);
  const unconditional = transfers.filter((t) => !t.onwardTerms);
  if (unconditional.length > 0) open.push(`No condition is recorded against passing the data on to another country (reg. 47) for: ${to(unconditional)}.`);
  const unlinked = transfers.filter((t) => !t.activityId || !activity.has(t.activityId));
  if (unlinked.length > 0) open.push(`Not linked to a processing activity: ${to(unlinked)}.`);
  for (const t of transfers) {
    const a = t.activityId ? activity.get(t.activityId) : undefined;
    if (a && !a.crossBorder) open.push(`The transfer to ${t.recipient} is recorded for ${a.name}, which the RoPA doesn't say sends data outside Kenya.`);
  }

  const rows = transfers.map((t) => [
    t.recipient,
    (t.activityId && activity.get(t.activityId)?.name) || "—",
    t.countries || "—",
    TRANSFER_BASES[t.basis as TransferBasis] ?? t.basis,
    formatDate(t.reviewOn),
    TRANSFER_STATUS_LABEL[statusOf.get(t.id)!],
  ]);

  return {
    key: "transfer",
    heading: "Transfers outside Kenya",
    basis: "Data Protection Act, 2019, ss.48 and 49; Data Protection (General) Regulations, 2021, Part VII",
    href: "/transfers",
    facts: [
      { label: "Activities sending data outside Kenya", value: count(sending.length) },
      { label: "Of those, with a transfer record", value: count(sending.length - uncovered.length) },
      { label: "Transfers on record", value: count(transfers.length) },
      { label: "With an impact assessment (ODPC guidance, where it applies)", value: count(transfers.filter((t) => t.impactAssessedOn).length) },
    ],
    table: rows.length > 0 ? { columns: ["Recipient", "Activity", "Countries", "Relies on", "Next review", "Status"], rows } : undefined,
    open,
  };
}

function disposalSection(input: ReportInput, today: string, periodFrom: string): ReportSection {
  const disposals = [...input.disposals].sort((a, b) => b.disposedOn.localeCompare(a.disposedOn));
  const latest = latestByActivity(disposals);
  const lastRound = latestRoundByActivity(disposals);
  const statusOf = new Map(disposals.map((d) => [d.id, disposalStatus(d, lastRound, today)]));
  const roundsDue = retentionRoundsDue(input.activities, disposals, today);
  const scheduled = input.activities.filter((a) => hasRetentionSchedule(a)).length;
  const activityName = new Map(input.activities.map((a) => [a.id, a.name]));
  const inPeriod = disposals.filter((d) => d.disposedOn >= periodFrom);
  const due = disposals.filter((d) => statusOf.get(d.id) === "next_due");
  // A disposal from before the period still belongs here while its next round is outstanding.
  const listed = disposals.filter((d) => inPeriod.includes(d) || due.includes(d));
  // Named by activity and date. The free-text description stays out, since it may say whose records went.
  const nameOf = (d: ReportDisposal) => (d.activityId && activityName.get(d.activityId)) || "No activity linked";

  const open: string[] = [];
  if (disposals.length === 0 && input.activities.length > 0) open.push("No disposal of personal data, or check that nothing had to go, is recorded.");
  for (const d of due) {
    open.push(`The next round after ${formatDate(d.disposedOn)}${d.activityId && activityName.has(d.activityId) ? ` for ${nameOf(d)}` : ""} was due on ${formatDate(d.nextOn)}.`);
  }
  for (const { activity, on } of roundsDue) {
    open.push(`Going through the ${activity.name} data was due on ${formatDate(on)}, given its retention period of ${describeRetention(activity)}.`);
  }
  if (disposals.length > 0 && inPeriod.length === 0 && due.length === 0) {
    open.push(`No disposal or retention check is recorded in the last ${REPORT_PERIOD_MONTHS} months. The most recent was on ${formatDate(disposals[0].disposedOn)}.`);
  }
  const unevidenced = listed.filter((d) => !d.evidence);
  if (unevidenced.length > 0) {
    open.push(`Where the proof is kept isn't recorded for the ${unevidenced.every(isCheck) ? "check" : unevidenced.some(isCheck) ? "disposal or check" : "disposal"}${unevidenced.length === 1 ? "" : "s"} on: ${unevidenced.map((d) => formatDate(d.disposedOn)).join(", ")}.`);
  }

  const gone = inPeriod.filter((d) => !isCheck(d));
  const lastGone = disposals.find((d) => !isCheck(d));
  const uncounted = gone.filter((d) => d.recordCount === null).length;
  const records = inPeriod.reduce((n, d) => n + (d.recordCount ?? 0), 0);
  const covered = input.activities.filter((a) => latest.has(a.id)).length;
  const rows = listed.map((d) => [
    formatDate(d.disposedOn),
    nameOf(d),
    reasonLabel(d.reason),
    methodLabel(d.method),
    isCheck(d) ? "—" : d.recordCount === null ? "Not counted" : count(d.recordCount),
    formatDate(d.nextOn),
    DISPOSAL_STATUS_LABEL[statusOf.get(d.id)!],
  ]);

  return {
    key: "disposal",
    heading: "Retention and disposal",
    basis: "Data Protection Act, 2019, s.39 (limitation of retention)",
    href: "/disposals",
    facts: [
      { label: "Disposals in the period", value: count(gone.length) },
      { label: "Checks in the period that found nothing to dispose of", value: count(inPeriod.length - gone.length) },
      {
        label: "Records disposed of in the period",
        value: `${records}${uncounted > 0 ? `, with ${plural(uncounted, "disposal")} not counted` : ""}`,
      },
      { label: "Most recent disposal", value: lastGone ? formatDate(lastGone.disposedOn) : "None recorded" },
      { label: "Activities with a disposal or check on record", value: `${covered} of ${input.activities.length}` },
      { label: "Activities giving their retention period as a length", value: `${scheduled} of ${input.activities.length}` },
    ],
    table: rows.length > 0 ? { columns: ["Done on", "Activity", "Why", "How", "Records", "Next round", "Status"], rows } : undefined,
    open,
  };
}

function trainingSection(input: ReportInput, today: string, periodFrom: string): ReportSection {
  const sessions = [...input.training].sort((a, b) => b.heldOn.localeCompare(a.heldOn));
  const refreshed = refreshedIds(sessions);
  const statusOf = new Map(sessions.map((s) => [s.id, trainingStatus(s, refreshed, today)]));
  const inPeriod = sessions.filter((s) => s.heldOn >= periodFrom);
  const due = sessions.filter((s) => statusOf.get(s.id) === "refresher_due");
  // A session from before the period still belongs here while its refresher is outstanding.
  const listed = sessions.filter((s) => inPeriod.includes(s) || due.includes(s));

  const open: string[] = [];
  if (sessions.length === 0) open.push("No data protection training is recorded.");
  for (const s of due) open.push(`The refresher for ${s.title}, held ${formatDate(s.heldOn)}, was due on ${formatDate(s.refresherOn)}.`);
  if (sessions.length > 0 && inPeriod.length === 0 && due.length === 0) {
    open.push(`No training is recorded in the last ${REPORT_PERIOD_MONTHS} months. The most recent session was on ${formatDate(sessions[0].heldOn)}.`);
  }
  const unevidenced = listed.filter((s) => !s.evidence);
  if (unevidenced.length > 0) open.push(`Where the attendance record is kept isn't recorded for: ${titles(unevidenced)}.`);

  const uncounted = inPeriod.filter((s) => s.attendeeCount === null).length;
  const attendances = inPeriod.reduce((n, s) => n + (s.attendeeCount ?? 0), 0);
  const rows = listed.map((s) => [
    formatDate(s.heldOn),
    s.title,
    s.audience,
    s.attendeeCount === null ? "Not counted" : count(s.attendeeCount),
    formatDate(s.refresherOn),
    TRAINING_STATUS_LABEL[statusOf.get(s.id)!],
  ]);

  return {
    key: "training",
    heading: "Staff training",
    basis: "Data Protection Act, 2019, s.41 (organisational measures)",
    href: "/training",
    facts: [
      { label: "Sessions held in the period", value: count(inPeriod.length) },
      // Someone at two sessions counts twice, so this is attendances and says so.
      {
        label: "Attendances at those sessions",
        value: `${attendances}${uncounted > 0 ? `, with ${plural(uncounted, "session")} not counted` : ""}`,
      },
      { label: "Most recent session", value: sessions.length > 0 ? formatDate(sessions[0].heldOn) : "None recorded" },
    ],
    table: rows.length > 0 ? { columns: ["Held", "Session", "For", "Attended", "Refresher due", "Status"], rows } : undefined,
    open,
  };
}

function policySection(input: ReportInput, today: string): ReportSection {
  const policies = [...input.policies].sort((a, b) => a.title.localeCompare(b.title));
  const statusOf = new Map(policies.map((p) => [p.id, policyStatus(p, today)]));
  const drafts = policies.filter((p) => statusOf.get(p.id) === "draft");
  const due = policies.filter((p) => statusOf.get(p.id) === "review_due");

  const open: string[] = [];
  if (policies.length === 0) open.push("No data protection policy or procedure is recorded.");
  else if (!policies.some((p) => p.kind === "data_protection")) open.push("No data protection policy is on the register.");
  if (drafts.length > 0) open.push(`Not yet approved: ${titles(drafts)}.`);
  for (const p of due) open.push(`${p.title} was due for review on ${formatDate(p.reviewOn)}.`);
  for (const p of policies) {
    const publication = publicationIssue(p);
    if (publication === "unpublished") open.push(`${p.title} isn't recorded as published (reg. 23(1)).`);
    if (publication === "outdated") open.push(`${p.title} was last published on ${formatDate(p.publishedOn)}, before the version approved on ${formatDate(p.approvedOn)}.`);
  }
  const unplaced = policies.filter((p) => !p.location);
  if (unplaced.length > 0) open.push(`Where the document is kept isn't recorded for: ${titles(unplaced)}.`);

  const rows = policies.map((p) => [
    p.title,
    POLICY_KINDS[p.kind as PolicyKind],
    p.owner || "—",
    formatDate(p.approvedOn),
    formatDate(p.publishedOn),
    formatDate(p.reviewOn),
    POLICY_STATUS_LABEL[statusOf.get(p.id)!],
  ]);

  return {
    key: "policy",
    heading: "Policies and procedures",
    basis: "Data Protection Act, 2019, s.41; Data Protection (General) Regulations, 2021, reg. 23",
    href: "/policies",
    facts: [
      { label: "Policies on the register", value: count(policies.length) },
      { label: "Approved", value: count(policies.length - drafts.length) },
      { label: "Due for review", value: count(due.length) },
      ...policies
        .filter((p) => p.kind === "data_protection")
        .map((p) => ({
          label: `Topics covered by ${p.title} (reg. 23(2) and ODPC guidance)`,
          value: `${POLICY_TOPIC_KEYS.length - uncoveredTopics(p).length} of ${POLICY_TOPIC_KEYS.length}`,
        })),
    ],
    table: rows.length > 0 ? { columns: ["Policy", "Kind", "Responsible", "Approved", "Published", "Next review", "Status"], rows } : undefined,
    open,
  };
}

export function buildComplianceReport(input: ReportInput): ComplianceReport {
  const today = todayInKenya(input.now);
  const periodFrom = addMonths(today, -REPORT_PERIOD_MONTHS);
  const sections = [
    registrationSection(input, today),
    ropaSection(input),
    noticeSection(input),
    dpoSection(input),
    consentSection(input, today),
    liaSection(input, today),
    dpiaSection(input, today),
    sensitiveSection(input),
    indirectSection(input),
    childrenSection(input),
    kenyaSection(input),
    automatedSection(input),
    aiSection(input, today),
    marketingSection(input),
    breachSection(input, periodFrom),
    requestSection(input, today, periodFrom),
    internalComplaintSection(input, today, periodFrom),
    complaintSection(input, today, periodFrom),
    processorSection(input, today),
    sharingSection(input, today),
    transferSection(input, today),
    disposalSection(input, today, periodFrom),
    trainingSection(input, today, periodFrom),
    policySection(input, today),
  ];
  return { preparedOn: today, periodFrom, sections, openCount: sections.reduce((n, s) => n + s.open.length, 0) };
}
