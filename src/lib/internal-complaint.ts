// Complaints people make straight to the organisation about their personal
// data. The Act sets no procedure or deadline for these. The ODPC's 2026
// guidance note on data protection policies asks for a central log with the
// date, the type and the action taken, for checks on anyone complaining for
// someone else, and for telling people they can go to the Data Commissioner.
// What the ODPC itself sends is in ./complaint.

import { daysBetween, formatDate } from "./dates";

export const INTERNAL_COMPLAINT_KINDS = {
  disclosure: "Their data was shared with, or seen by, someone it shouldn't have been",
  use: "Their data was used for something they didn't expect or agree to",
  not_told: "They weren't told how their data is used",
  excessive: "Too much data was asked for, or it was kept too long",
  accuracy: "Their data is wrong or out of date",
  rights: "A request about their data wasn't dealt with properly",
  marketing: "They got marketing messages they didn't want",
  images: "CCTV, photos or recordings of them",
  automated: "A decision about them made by a computer or AI",
  other: "Something else",
} as const;

export type InternalComplaintKind = keyof typeof INTERNAL_COMPLAINT_KINDS;
export const INTERNAL_COMPLAINT_KIND_KEYS = Object.keys(INTERNAL_COMPLAINT_KINDS) as InternalComplaintKind[];

/** The same, for a table. */
export const INTERNAL_COMPLAINT_KIND_SHORT: Record<InternalComplaintKind, string> = {
  disclosure: "Shared or exposed",
  use: "Unexpected use",
  not_told: "Not told",
  excessive: "Too much, or kept too long",
  accuracy: "Wrong data",
  rights: "Request not dealt with",
  marketing: "Unwanted marketing",
  images: "CCTV, photos or recordings",
  automated: "Automated decision",
  other: "Other",
};

/** Another record a complaint of this kind may also need, because that one has a deadline. */
export const ALSO_LOG: Partial<Record<InternalComplaintKind, { text: string; label: string; href: string }>> = {
  disclosure: {
    text: "If their data did reach someone it shouldn't have, that's a data breach, and you may have only 72 hours to tell the ODPC. Log it as a breach too.",
    label: "Log a data breach",
    href: "/breaches/new",
  },
  ...Object.fromEntries(
    (["accuracy", "rights", "marketing", "excessive", "automated"] as const).map((k) => [
      k,
      {
        text: "If they're also asking you to do something with their data, such as show, correct or delete it, or stop using it, log that as a data subject request too. Those have deadlines of their own.",
        label: "Log a data subject request",
        href: "/requests/new",
      },
    ]),
  ),
};

export interface InternalComplaintLike {
  receivedOn: string;
  /** The day the organisation means to reply by. The law gives none. */
  replyBy: string | null;
  repliedOn: string | null;
  handledBy: string;
  /** Someone complained for the person the data is about. */
  onBehalf: boolean;
  authorityProof: string;
  actionTaken: string;
  /** They were told they can go to the Data Commissioner. */
  toldOfOdpc: boolean;
}

export type InternalComplaintStatus = "open" | "overdue" | "replied";

export function internalComplaintStatus(c: Pick<InternalComplaintLike, "replyBy" | "repliedOn">, today: string): InternalComplaintStatus {
  if (c.repliedOn) return "replied";
  return c.replyBy && c.replyBy < today ? "overdue" : "open";
}

export const INTERNAL_COMPLAINT_STATUS_LABEL: Record<InternalComplaintStatus, string> = {
  open: "Waiting for a reply",
  overdue: "Reply overdue",
  replied: "Replied",
};

/** How long someone has waited, or waited until the reply, in days. */
export function daysWaited(c: Pick<InternalComplaintLike, "receivedOn" | "repliedOn">, today: string): number {
  return daysBetween(c.receivedOn, c.repliedOn ?? today);
}

/** What the record still needs. What only a reply settles is asked for once there is one. */
export function internalComplaintGaps(c: InternalComplaintLike): string[] {
  const gaps: string[] = [];
  if (c.onBehalf && !c.authorityProof) {
    gaps.push("Say how you checked they may act for the person, such as a signed letter. Do this before telling them anything about that person's data.");
  }
  if (!c.handledBy) gaps.push(c.repliedOn ? "Say who dealt with it." : "Say who is dealing with it.");
  if (!c.repliedOn) return gaps;
  if (!c.actionTaken) gaps.push("Say what you found and did about it.");
  if (!c.toldOfOdpc) gaps.push("Tell them they can take it to the Data Commissioner if they aren't satisfied, then tick the box below.");
  return gaps;
}

/** How a complaint is named outside its own page. Who made it is never given. */
export function internalComplaintName(c: Pick<InternalComplaintLike, "receivedOn">): string {
  return `the complaint made to you on ${formatDate(c.receivedOn)}`;
}

/** What handling a complaint should cover. */
export const HANDLING_STEPS = [
  "Tell them you've received it, who is dealing with it and when they'll hear back",
  "If someone is complaining for another person, check they may before sharing anything about that person",
  "Find out what happened: ask the staff involved, and look at the records and the privacy notice they were given",
  "Put it right for them, and for anyone else it affected",
  "Reply in writing with what you found and what you've done",
  "Tell them they can complain to the Data Commissioner if they aren't satisfied",
  "Change whatever let it happen, such as a form, a setting or staff training",
] as const;
