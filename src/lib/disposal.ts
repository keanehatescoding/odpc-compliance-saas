import { daysBetween } from "./dates";

// The personal data an organisation has got rid of. Section 39 of the Data
// Protection Act, 2019 says personal data is kept only as long as reasonably
// necessary for its purpose, and is then deleted, erased, anonymised or
// pseudonymised. The RoPA says how long each activity keeps its data; a dated
// log of disposals is how an organisation shows it kept to that. Regulation
// 19(3) and (4) of the General Regulations also ask for periodic audits of what
// is kept, and one that rightly finds nothing to get rid of still has to be on
// record. Plain-language summary; check against current ODPC guidance before relying on it.

export const DISPOSAL_METHODS = {
  deleted: "Deleted from systems",
  shredded: "Shredded or destroyed",
  anonymised: "Anonymised",
  returned: "Returned or handed over",
  other: "Another way",
} as const;

export type DisposalMethod = keyof typeof DISPOSAL_METHODS;
export const DISPOSAL_METHOD_KEYS = Object.keys(DISPOSAL_METHODS) as DisposalMethod[];

export const DISPOSAL_REASONS = {
  retention: "Retention period ended",
  erasure: "Someone asked for erasure",
  consent_withdrawn: "Consent was withdrawn",
  purpose_ended: "No longer needed",
  other: "Another reason",
} as const;

export type DisposalReason = keyof typeof DISPOSAL_REASONS;
export const DISPOSAL_REASON_KEYS = Object.keys(DISPOSAL_REASONS) as DisposalReason[];

/** The method and the reason kept for a check that found nothing to dispose of. Neither is offered as a choice. */
export const NOTHING_DUE = "none";

/** Every value stored, with the one a check uses. */
export const STORED_METHODS = [...DISPOSAL_METHOD_KEYS, NOTHING_DUE] as const;
export const STORED_REASONS = [...DISPOSAL_REASON_KEYS, NOTHING_DUE] as const;

/** Whether the record is a check that found nothing to dispose of. */
export function isCheck(d: { method?: string }): boolean {
  return d.method === NOTHING_DUE;
}

export function methodLabel(method: string): string {
  return (DISPOSAL_METHODS as Record<string, string>)[method] ?? "Nothing had to go";
}

export function reasonLabel(reason: string): string {
  return (DISPOSAL_REASONS as Record<string, string>)[reason] ?? "Retention check";
}

export interface DisposalLike {
  id: string;
  activityId: string | null;
  disposedOn: string;
  nextOn: string | null;
}

export type DisposalStatus = "done" | "next_due";

/** The date of the most recent disposal for each activity. */
export function latestByActivity(disposals: { activityId: string | null; disposedOn: string }[]): Map<string, string> {
  const latest = new Map<string, string>();
  for (const d of disposals) {
    if (d.activityId && d.disposedOn > (latest.get(d.activityId) ?? "")) latest.set(d.activityId, d.disposedOn);
  }
  return latest;
}

/**
 * Reasons that deal with one person's records rather than going through the
 * activity's data. Getting rid of someone's records after an erasure request
 * or a withdrawn consent doesn't do the round for everything else.
 */
const INDIVIDUAL_REASONS: readonly string[] = ["erasure", "consent_withdrawn"] satisfies DisposalReason[];

/** Whether a disposal went through the activity's data, rather than one person's. A disposal with no reason given counts. */
export function countsAsRound(d: { reason?: string }): boolean {
  return d.reason === undefined || !INDIVIDUAL_REASONS.includes(d.reason);
}

/** The date of the most recent disposal round for each activity, leaving out disposals for one person. */
export function latestRoundByActivity(disposals: { activityId: string | null; disposedOn: string; reason?: string }[]): Map<string, string> {
  return latestByActivity(disposals.filter(countsAsRound));
}

/** Whether a later round has been recorded for the same activity. Pass `latest` from `latestRoundByActivity`. */
export function followedUp(d: DisposalLike, latest: Map<string, string>): boolean {
  return d.activityId !== null && (latest.get(d.activityId) ?? "") > d.disposedOn;
}

/**
 * Where a disposal stands. The next round counts as due once its date arrives,
 * unless a later round for the same activity shows it has been done.
 */
export function disposalStatus(d: DisposalLike, latest: Map<string, string>, today: string): DisposalStatus {
  if (followedUp(d, latest)) return "done";
  return d.nextOn && d.nextOn <= today ? "next_due" : "done";
}

export const DISPOSAL_STATUS_LABEL: Record<DisposalStatus, string> = {
  done: "Done",
  next_due: "Next round due",
};

/** Days from today to the next round (negative once passed), or null when none is set. */
export function daysToNextDisposal(d: { nextOn: string | null }, today: string): number | null {
  return d.nextOn ? daysBetween(today, d.nextOn) : null;
}

/** What to check before and after getting rid of personal data, as a checklist for whoever carries it out. */
export const DISPOSAL_CHECKS = [
  "Every copy goes: backups, exports, email attachments, phones and paper, not only the main system",
  "Your processors delete or return their copies too, and confirm it in writing",
  "Nothing you still have to keep is included: records another law sets a longer period for, such as tax, or anything an open request, complaint or court case needs",
  "Paper is shredded or burned, not put out with the rubbish, and devices are wiped before they are sold or thrown away",
  "Anonymised data can't be traced back to a person, even combined with what else you hold",
  "You keep a note of what went, when, how and who approved it, and not a copy of the data itself",
] as const;

/** What a check of the data that is kept should look at (regulation 19(4)). */
export const RETENTION_CHECKS = [
  "Whether anything is past its retention period, or no longer needed. Delete it for good, and record that as a disposal",
  "Whether what stays is accurate and up to date",
  "Whether you can still say why you keep it",
  "Whether it is well enough protected, including backups, paper and what processors hold",
  "What should happen to it when its retention period ends",
] as const;

export interface DisposalGapInput {
  method?: string;
  activityId: string | null;
  recordCount: number | null;
  authorisedBy: string;
  evidence: string;
}

/** What the record still needs before it's good evidence. */
export function disposalGaps(d: DisposalGapInput): string[] {
  const gaps: string[] = [];
  if (isCheck(d)) {
    if (!d.activityId) gaps.push("Link the processing activity the data belongs to. Without it, the check doesn't count as that activity's round.");
    if (!d.authorisedBy) gaps.push("Say who approved keeping the data.");
    if (!d.evidence) gaps.push("Say where the proof is kept, such as a signed note or the list of what was looked at.");
    return gaps;
  }
  if (!d.activityId) gaps.push("Link the processing activity the data belonged to, so the disposal can be checked against its retention period.");
  if (d.recordCount === null) gaps.push("Record roughly how many records it covered.");
  if (!d.authorisedBy) gaps.push("Say who authorised it.");
  if (!d.evidence) gaps.push("Say where the proof is kept, such as a destruction certificate, a deletion log or a signed note.");
  return gaps;
}
