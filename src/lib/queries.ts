import "server-only";
import { and, asc, count, desc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import {
  breachActivities,
  breaches,
  complaints,
  internalComplaints,
  breachUpdates,
  dpiaRisks,
  dpias,
  interestAssessments,
  particularChanges,
  processingActivities,
  sharingRecords,
  transfers,
  consentRecords,
  disposals,
  policies,
  processorActivities,
  subProcessors,
  processors,
  registrations,
  reminderLog,
  reviewReminderLog,
  subjectRequests,
  trainingSessions,
  users,
} from "@/db/schema";
import { buildComplianceReport, type ReportActivity, type ReportOrg } from "./compliance-report";
import { buildPrivacyNotice, controlled, noticeAudiences, type NoticeActivity, type NoticeOrg } from "./privacy-notice";
import type { ActivityInput } from "./ropa";

// Every query takes the organisation id explicitly so tenant scoping is visible at each call site.

export function listRegistrations(orgId: string) {
  return db.select().from(registrations).where(eq(registrations.orgId, orgId)).orderBy(asc(registrations.role));
}

export async function getRegistration(orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(registrations)
    .where(and(eq(registrations.orgId, orgId), eq(registrations.id, id)))
    .limit(1);
  return row ?? null;
}

/** Changes to the registered particulars, newest first. */
export function listParticularChanges(orgId: string) {
  return db
    .select()
    .from(particularChanges)
    .where(eq(particularChanges.orgId, orgId))
    .orderBy(desc(particularChanges.changedOn), desc(particularChanges.createdAt));
}

export async function getParticularChange(orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(particularChanges)
    .where(and(eq(particularChanges.orgId, orgId), eq(particularChanges.id, id)))
    .limit(1);
  return row ?? null;
}

export function listActivities(orgId: string) {
  return db
    .select()
    .from(processingActivities)
    .where(eq(processingActivities.orgId, orgId))
    .orderBy(asc(processingActivities.name));
}

export async function getActivity(orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(processingActivities)
    .where(and(eq(processingActivities.orgId, orgId), eq(processingActivities.id, id)))
    .limit(1);
  return row ?? null;
}

export function recentReminders(orgId: string, limit = 5) {
  return db
    .select({
      id: reminderLog.id,
      role: registrations.role,
      thresholdDays: reminderLog.thresholdDays,
      recipients: reminderLog.recipients,
      sentAt: reminderLog.sentAt,
    })
    .from(reminderLog)
    .innerJoin(registrations, eq(registrations.id, reminderLog.registrationId))
    // Not one a run is still sending.
    .where(and(eq(registrations.orgId, orgId), isNotNull(reminderLog.sentAt)))
    .orderBy(desc(reminderLog.sentAt))
    .limit(limit)
    .then((rows) => rows.map((r) => ({ ...r, sentAt: r.sentAt! })));
}

/** The latest review summaries emailed, with how many reviews each announced. */
export function recentReviewReminders(orgId: string, limit = 5) {
  return db
    .select({ sentAt: reviewReminderLog.sentAt, recipients: reviewReminderLog.recipients, items: count() })
    .from(reviewReminderLog)
    .where(and(eq(reviewReminderLog.orgId, orgId), isNotNull(reviewReminderLog.sentAt)))
    .groupBy(reviewReminderLog.sentAt, reviewReminderLog.recipients)
    .orderBy(desc(reviewReminderLog.sentAt))
    .limit(limit)
    .then((rows) => rows.map((r) => ({ ...r, sentAt: r.sentAt! })));
}

export function listBreaches(orgId: string) {
  return db.select().from(breaches).where(eq(breaches.orgId, orgId)).orderBy(desc(breaches.discoveredAt));
}

export async function getBreach(orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(breaches)
    .where(and(eq(breaches.orgId, orgId), eq(breaches.id, id)))
    .limit(1);
  return row ?? null;
}

/** The RoPA activities linked to a breach (already org-scoped via the breach). */
export function breachActivityList(breachId: string) {
  return db
    .select({ id: processingActivities.id, name: processingActivities.name })
    .from(breachActivities)
    .innerJoin(processingActivities, eq(processingActivities.id, breachActivities.activityId))
    .where(eq(breachActivities.breachId, breachId))
    .orderBy(asc(processingActivities.name));
}

export function listBreachUpdates(breachId: string) {
  return db
    .select({
      id: breachUpdates.id,
      note: breachUpdates.note,
      inNotice: breachUpdates.inNotice,
      // Read together with the choice, so a draft can tell who the entry was chosen for.
      role: breaches.role,
      createdAt: breachUpdates.createdAt,
      author: users.name,
    })
    .from(breachUpdates)
    .innerJoin(breaches, eq(breaches.id, breachUpdates.breachId))
    .leftJoin(users, eq(users.id, breachUpdates.userId))
    .where(eq(breachUpdates.breachId, breachId))
    .orderBy(desc(breachUpdates.createdAt));
}

export function listDpias(orgId: string) {
  return db
    .select({ dpia: dpias, activityName: processingActivities.name })
    .from(dpias)
    .leftJoin(processingActivities, eq(processingActivities.id, dpias.activityId))
    .where(eq(dpias.orgId, orgId))
    .orderBy(asc(dpias.title));
}

export async function getDpia(orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(dpias)
    .where(and(eq(dpias.orgId, orgId), eq(dpias.id, id)))
    .limit(1);
  return row ?? null;
}

export async function getDpiaForActivity(orgId: string, activityId: string) {
  const [row] = await db
    .select()
    .from(dpias)
    .where(and(eq(dpias.orgId, orgId), eq(dpias.activityId, activityId)))
    .limit(1);
  return row ?? null;
}

/** A DPIA's risks in table order (already org-scoped via the DPIA). */
export function listDpiaRisks(dpiaId: string) {
  return db.select().from(dpiaRisks).where(eq(dpiaRisks.dpiaId, dpiaId)).orderBy(asc(dpiaRisks.position));
}

/** Every DPIA risk in the organisation, for summarising residual risk per DPIA. */
export function listOrgDpiaRisks(orgId: string) {
  return db
    .select({
      dpiaId: dpiaRisks.dpiaId,
      residualLikelihood: dpiaRisks.residualLikelihood,
      residualSeverity: dpiaRisks.residualSeverity,
    })
    .from(dpiaRisks)
    .innerJoin(dpias, eq(dpias.id, dpiaRisks.dpiaId))
    .where(eq(dpias.orgId, orgId));
}

export function listSubjectRequests(orgId: string) {
  return db
    .select()
    .from(subjectRequests)
    .where(eq(subjectRequests.orgId, orgId))
    .orderBy(desc(subjectRequests.receivedOn), desc(subjectRequests.createdAt));
}

export async function getSubjectRequest(orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(subjectRequests)
    .where(and(eq(subjectRequests.orgId, orgId), eq(subjectRequests.id, id)))
    .limit(1);
  return row ?? null;
}

/** Complaints made to the organisation itself, newest first. */
export function listInternalComplaints(orgId: string) {
  return db
    .select()
    .from(internalComplaints)
    .where(eq(internalComplaints.orgId, orgId))
    .orderBy(desc(internalComplaints.receivedOn), desc(internalComplaints.createdAt));
}

export async function getInternalComplaint(orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(internalComplaints)
    .where(and(eq(internalComplaints.orgId, orgId), eq(internalComplaints.id, id)))
    .limit(1);
  return row ?? null;
}

/** Complaints and notices from the ODPC, newest first. */
export function listComplaints(orgId: string) {
  return db.select().from(complaints).where(eq(complaints.orgId, orgId)).orderBy(desc(complaints.receivedOn), desc(complaints.createdAt));
}

export async function getComplaint(orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(complaints)
    .where(and(eq(complaints.orgId, orgId), eq(complaints.id, id)))
    .limit(1);
  return row ?? null;
}

export function listProcessors(orgId: string) {
  return db.select().from(processors).where(eq(processors.orgId, orgId)).orderBy(asc(processors.name));
}

export async function getProcessor(orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(processors)
    .where(and(eq(processors.orgId, orgId), eq(processors.id, id)))
    .limit(1);
  return row ?? null;
}

/** Which processor handles which RoPA activity, across the organisation. */
export function listProcessorLinks(orgId: string) {
  return db
    .select({ processorId: processorActivities.processorId, activityId: processorActivities.activityId })
    .from(processorActivities)
    .innerJoin(processors, eq(processors.id, processorActivities.processorId))
    .where(eq(processors.orgId, orgId));
}

/** Everyone the organisation's processors pass data on to, by name. */
export function listSubProcessors(orgId: string) {
  return db
    .select({ sub: subProcessors })
    .from(subProcessors)
    .innerJoin(processors, eq(processors.id, subProcessors.processorId))
    .where(eq(processors.orgId, orgId))
    .orderBy(asc(subProcessors.name), asc(subProcessors.createdAt))
    .then((rows) => rows.map((r) => r.sub));
}

export async function getSubProcessor(orgId: string, processorId: string, id: string) {
  const [row] = await db
    .select({ sub: subProcessors, processor: processors })
    .from(subProcessors)
    .innerJoin(processors, eq(processors.id, subProcessors.processorId))
    .where(and(eq(processors.orgId, orgId), eq(processors.id, processorId), eq(subProcessors.id, id)))
    .limit(1);
  return row ?? null;
}

/** The processors that handle an activity's data, by name. */
export function activityProcessors(orgId: string, activityId: string) {
  return db
    .select({ processor: processors })
    .from(processorActivities)
    .innerJoin(processors, eq(processors.id, processorActivities.processorId))
    .where(and(eq(processors.orgId, orgId), eq(processorActivities.activityId, activityId)))
    .orderBy(asc(processors.name))
    .then((rows) => rows.map((r) => r.processor));
}

/** Training sessions, most recent first. */
export function listTrainingSessions(orgId: string) {
  return db.select().from(trainingSessions).where(eq(trainingSessions.orgId, orgId)).orderBy(desc(trainingSessions.heldOn), asc(trainingSessions.title));
}

export async function getTrainingSession(orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(trainingSessions)
    .where(and(eq(trainingSessions.orgId, orgId), eq(trainingSessions.id, id)))
    .limit(1);
  return row ?? null;
}

/** Consent records, by name. */
export function listConsentRecords(orgId: string) {
  return db.select().from(consentRecords).where(eq(consentRecords.orgId, orgId)).orderBy(asc(consentRecords.name), asc(consentRecords.createdAt));
}

export async function getConsentRecord(orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(consentRecords)
    .where(and(eq(consentRecords.orgId, orgId), eq(consentRecords.id, id)))
    .limit(1);
  return row ?? null;
}

/** The consent records an activity relies on, by name. */
export function activityConsents(orgId: string, activityId: string) {
  return db
    .select()
    .from(consentRecords)
    .where(and(eq(consentRecords.orgId, orgId), eq(consentRecords.activityId, activityId)))
    .orderBy(asc(consentRecords.name), asc(consentRecords.createdAt));
}

/** Legitimate interest assessments, by name. */
export function listInterestAssessments(orgId: string) {
  return db
    .select()
    .from(interestAssessments)
    .where(eq(interestAssessments.orgId, orgId))
    .orderBy(asc(interestAssessments.name), asc(interestAssessments.createdAt));
}

export async function getInterestAssessment(orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(interestAssessments)
    .where(and(eq(interestAssessments.orgId, orgId), eq(interestAssessments.id, id)))
    .limit(1);
  return row ?? null;
}

/** The legitimate interest assessments for an activity, by name. */
export function activityAssessments(orgId: string, activityId: string) {
  return db
    .select()
    .from(interestAssessments)
    .where(and(eq(interestAssessments.orgId, orgId), eq(interestAssessments.activityId, activityId)))
    .orderBy(asc(interestAssessments.name), asc(interestAssessments.createdAt));
}

/** Transfers outside Kenya, by recipient. */
export function listTransfers(orgId: string) {
  return db.select().from(transfers).where(eq(transfers.orgId, orgId)).orderBy(asc(transfers.recipient), asc(transfers.createdAt));
}

export async function getTransfer(orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(transfers)
    .where(and(eq(transfers.orgId, orgId), eq(transfers.id, id)))
    .limit(1);
  return row ?? null;
}

/** The transfers outside Kenya recorded for an activity, by recipient. */
export function activityTransfers(orgId: string, activityId: string) {
  return db
    .select()
    .from(transfers)
    .where(and(eq(transfers.orgId, orgId), eq(transfers.activityId, activityId)))
    .orderBy(asc(transfers.recipient), asc(transfers.createdAt));
}

/** Data shared with other organisations, by organisation. */
export function listSharing(orgId: string) {
  return db.select().from(sharingRecords).where(eq(sharingRecords.orgId, orgId)).orderBy(asc(sharingRecords.recipient), asc(sharingRecords.createdAt));
}

export async function getSharing(orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(sharingRecords)
    .where(and(eq(sharingRecords.orgId, orgId), eq(sharingRecords.id, id)))
    .limit(1);
  return row ?? null;
}

/** The sharing recorded for an activity, by organisation. */
export function activitySharing(orgId: string, activityId: string) {
  return db
    .select()
    .from(sharingRecords)
    .where(and(eq(sharingRecords.orgId, orgId), eq(sharingRecords.activityId, activityId)))
    .orderBy(asc(sharingRecords.recipient), asc(sharingRecords.createdAt));
}

/** Disposals, newest first. */
export function listDisposals(orgId: string) {
  return db.select().from(disposals).where(eq(disposals.orgId, orgId)).orderBy(desc(disposals.disposedOn), desc(disposals.createdAt));
}

/** Policies and procedures, by title. */
export function listPolicies(orgId: string) {
  return db.select().from(policies).where(eq(policies.orgId, orgId)).orderBy(asc(policies.title), asc(policies.createdAt));
}

/**
 * The organisation's privacy notice. `requested` picks the people it's for, by
 * a category of data subject from the RoPA, and none means everyone. `notice`
 * is null when it names a category the RoPA doesn't have.
 */
export async function getPrivacyNotice(org: NoticeOrg & { id: string }, requested: string | null | undefined, today: string) {
  const [rows, regs, processorRows, links, consents, assessments, transferRows] = await Promise.all([
    listActivities(org.id),
    listRegistrations(org.id),
    listProcessors(org.id),
    listProcessorLinks(org.id),
    listConsentRecords(org.id),
    listInterestAssessments(org.id),
    listTransfers(org.id),
  ]);
  const linked = new Map<string, Set<string>>();
  for (const l of links) {
    const ids = linked.get(l.activityId);
    if (ids) ids.add(l.processorId);
    else linked.set(l.activityId, new Set([l.processorId]));
  }
  const activities: NoticeActivity[] = rows.map((a) => {
    const ids = linked.get(a.id);
    return {
      ...(a as ActivityInput),
      processors: ids ? processorRows.filter((p) => ids.has(p.id)).map((p) => p.name) : [],
      consents: consents.filter((c) => c.activityId === a.id),
      assessments: assessments.filter((l) => l.activityId === a.id),
      transfers: transferRows.filter((t) => t.activityId === a.id),
    };
  });
  const audiences = noticeAudiences(controlled(activities));
  const wanted = requested?.trim().toLowerCase() || null;
  const audience = wanted === null ? null : audiences.find((a) => a.toLowerCase() === wanted);
  const notice = audience === undefined ? null : buildPrivacyNotice({ org, activities, registrations: regs, audience, today });
  return { notice, audiences, activityCount: activities.length };
}

/** The organisation's compliance report as of `now`, from every record it keeps. */
export async function getComplianceReport(org: ReportOrg & { id: string }, now: Date) {
  const [regs, changes, activities, dpiaRows, dpiaRisks, breachRows, requests, complaintRows, processorRows, processorLinks, training, consents, assessments, transferRows, disposalRows, policyRows, subProcessorRows, sharingRows, internalComplaintRows] = await Promise.all([
    listRegistrations(org.id),
    listParticularChanges(org.id),
    listActivities(org.id),
    listDpias(org.id),
    listOrgDpiaRisks(org.id),
    listBreaches(org.id),
    listSubjectRequests(org.id),
    listComplaints(org.id),
    listProcessors(org.id),
    listProcessorLinks(org.id),
    listTrainingSessions(org.id),
    listConsentRecords(org.id),
    listInterestAssessments(org.id),
    listTransfers(org.id),
    listDisposals(org.id),
    listPolicies(org.id),
    listSubProcessors(org.id),
    listSharing(org.id),
    listInternalComplaints(org.id),
  ]);
  return buildComplianceReport({
    org,
    registrations: regs,
    particularChanges: changes,
    activities: activities as ReportActivity[],
    dpias: dpiaRows.map((d) => d.dpia),
    dpiaRisks,
    breaches: breachRows,
    requests,
    complaints: complaintRows,
    processors: processorRows,
    processorLinks,
    subProcessors: subProcessorRows,
    training,
    consents,
    assessments,
    transfers: transferRows,
    sharing: sharingRows,
    internalComplaints: internalComplaintRows,
    disposals: disposalRows,
    policies: policyRows,
    now,
  });
}
