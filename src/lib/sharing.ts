import { daysBetween } from "./dates";
import { recipientsWithoutTransfer } from "./transfer";

// Sharing personal data with another organisation that decides for itself what
// to do with it, rather than one that handles it on your behalf (a processor).
// Regulation 21 of the Data Protection (General) Regulations, 2021 lets a
// controller or processor share personal data when asked. The request is made
// in writing and says what the data is for, how long it will be kept and how
// it will be protected (21(6)). Routine sharing, regular or planned ahead,
// needs an agreement before it starts (21(4)). Sharing within an organisation
// isn't data sharing (21(5)). The regulation doesn't mention sharing a law
// requires, such as a tax return; asking for no agreement or request there is
// our reading. Plain-language summary; check against current ODPC guidance
// before relying on it.

export const SHARING_DIRECTIONS = {
  give: "We give them data",
  receive: "They give us data",
  both: "Both, including data we pool together",
} as const;
export type SharingDirection = keyof typeof SHARING_DIRECTIONS;
export const SHARING_DIRECTION_KEYS = Object.keys(SHARING_DIRECTIONS) as SharingDirection[];

export const SHARING_FREQUENCIES = {
  routine: "Routine: regular, or planned ahead",
  one_off: "One-off: a single request",
} as const;
export type SharingFrequency = keyof typeof SHARING_FREQUENCIES;
export const SHARING_FREQUENCY_KEYS = Object.keys(SHARING_FREQUENCIES) as SharingFrequency[];

/** The same, for a table. */
export const SHARING_FREQUENCY_SHORT: Record<SharingFrequency, string> = { routine: "Routine", one_off: "One-off" };

export interface SharingLike {
  frequency: string;
  dataShared: string;
  purpose: string;
  retention: string;
  safeguards: string;
  /** The law that requires the sharing, when one does. */
  legalDuty: string;
  requestedOn: string | null;
  agreementSignedOn: string | null;
  reviewOn: string | null;
}

export type SharingStatus = "no_agreement" | "incomplete" | "review_due" | "complete";

/** Whether the sharing needs a signed agreement: routine sharing does, unless a law requires it. */
export function needsAgreement(s: Pick<SharingLike, "frequency" | "legalDuty">): boolean {
  return s.frequency === "routine" && !s.legalDuty;
}

/** Whether the sharing needs a written request: a one-off does, unless a law requires it. */
export function needsRequest(s: Pick<SharingLike, "frequency" | "legalDuty">): boolean {
  return s.frequency === "one_off" && !s.legalDuty;
}

/**
 * Where a record of sharing stands. A missing agreement comes first, because
 * routine sharing can't start without one. A review date that has arrived
 * counts as due.
 */
export function sharingStatus(s: SharingLike, today: string): SharingStatus {
  if (needsAgreement(s) && !s.agreementSignedOn) return "no_agreement";
  if (!s.dataShared || !s.purpose) return "incomplete";
  if (!s.legalDuty && (!s.retention || !s.safeguards)) return "incomplete";
  if (needsRequest(s) && !s.requestedOn) return "incomplete";
  return s.reviewOn && s.reviewOn <= today ? "review_due" : "complete";
}

export const SHARING_STATUS_LABEL: Record<SharingStatus, string> = {
  no_agreement: "No agreement",
  incomplete: "Not finished",
  review_due: "Review due",
  complete: "Complete",
};

/** Days from today to the review (negative once passed), or null when none is set. */
export function daysToSharingReview(s: Pick<SharingLike, "reviewOn">, today: string): number | null {
  return s.reviewOn ? daysBetween(today, s.reviewOn) : null;
}

/** Whether routine sharing began before its agreement was signed. It can't be put right later, so it isn't a gap. */
export function agreedLate(s: Pick<SharingLike, "frequency" | "legalDuty" | "agreementSignedOn"> & { startedOn: string | null }): boolean {
  return needsAgreement(s) && !!s.agreementSignedOn && !!s.startedOn && s.startedOn < s.agreementSignedOn;
}

/** What an agreement or a written request should cover, as a checklist for whoever writes or reviews one. */
export const SHARING_TEST = [
  "What the data is for. Neither side uses it for anything else",
  "Exactly which data is shared and how. Only what the purpose needs",
  "How long it is kept, and what happens to it then",
  "How it is protected from unlawful disclosure, with proof such as a policy, a certificate or a description of the controls",
  "Your lawful basis for sharing it, and theirs for using it",
  "Who answers when someone asks to see, correct or delete their data, and who tells whom when something has to be corrected or deleted",
  "How quickly each side tells the other about a breach",
  "Whether they may pass it on, and to whom",
  "When the agreement is reviewed, how it ends and what happens to the data then",
  "The privacy notice tells people who their data is shared with and why",
] as const;

export interface SharingGapInput extends SharingLike {
  recipient: string;
  direction: string;
  outsideKenya: boolean;
  requestRef: string;
  agreementRef: string;
}

export interface SharingActivity {
  id: string;
  name: string;
  crossBorder: boolean;
}

/**
 * What is missing when data goes to them outside Kenya: the activity's RoPA
 * entry saying so, or a transfer record that names them. Null when nothing is,
 * when data only comes in, or when there's no activity to check.
 */
export function sharingTransferGap(
  s: Pick<SharingGapInput, "recipient" | "direction" | "outsideKenya">,
  activity: SharingActivity | null,
  transfers: { activityId: string | null; recipient: string }[],
): string | null {
  if (!s.outsideKenya || s.direction === "receive" || !activity) return null;
  if (!activity.crossBorder) return `They're outside Kenya, but your RoPA doesn't say ${activity.name} sends data abroad. Update whichever is wrong.`;
  return recipientsWithoutTransfer([{ name: s.recipient, outsideKenya: true }], [activity], transfers).length > 0
    ? `They're outside Kenya, and no transfer record for ${activity.name} names ${s.recipient}. Add one saying what sending the data to them relies on.`
    : null;
}

/**
 * What the record still needs. `activity` is the RoPA activity the data
 * belongs to, or null when there is none, and `transfers` the organisation's
 * transfer records.
 */
export function sharingGaps(
  s: SharingGapInput,
  activity: SharingActivity | null,
  transfers: { activityId: string | null; recipient: string }[],
): string[] {
  const gaps: string[] = [];
  if (needsAgreement(s)) {
    if (!s.agreementSignedOn) gaps.push("Sign an agreement with them. Routine sharing needs one before it starts (regulation 21(4)).");
    else if (!s.agreementRef) gaps.push("Say where the signed agreement is kept.");
  }
  if (needsRequest(s)) {
    if (!s.requestedOn) gaps.push("Record the date of the written request. A request to share personal data has to be in writing (regulation 21(6)).");
    else if (!s.requestRef) gaps.push("Say where the written request is kept.");
  }
  if (!s.dataShared) gaps.push("Say what personal data is shared.");
  if (!s.purpose) gaps.push("Say what the data is for.");
  if (!s.legalDuty) {
    if (!s.retention) gaps.push("Say how long the data will be kept.");
    if (!s.safeguards) gaps.push("Say how the data will be protected, and what proof you have seen or given.");
  }
  if (!activity) gaps.push("Link the processing activity this data belongs to.");
  const transfer = sharingTransferGap(s, activity, transfers);
  if (transfer) gaps.push(transfer);
  return gaps;
}

/**
 * The status to show beside a record: one that still needs something, such as
 * where the agreement is kept, reads as not finished, even once its review is due.
 */
export function shownSharingStatus(
  s: SharingGapInput,
  activity: SharingActivity | null,
  transfers: { activityId: string | null; recipient: string }[],
  today: string,
): SharingStatus {
  const status = sharingStatus(s, today);
  return status !== "no_agreement" && sharingGaps(s, activity, transfers).length > 0 ? "incomplete" : status;
}
