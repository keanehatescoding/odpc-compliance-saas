import { addDays, daysBetween } from "./dates";

// Requests from data subjects exercising their rights under ss.26 and 34–40
// of the Data Protection Act, 2019. Response times come from the Data
// Protection (General) Regulations, 2021, counted in calendar days from the
// day the request was received. Plain-language summary; check against
// current ODPC guidance before relying on it.

export interface RequestKindInfo {
  label: string;
  /** For sentences: "Achieng's access request". */
  short: string;
  /** Days from receipt to respond, or null when the law gives no number. */
  days: number | null;
  /** When to respond, for a kind with no number of days. */
  timing?: string;
  /** What the law asks of you, shown while the request is open. */
  guidance?: string;
  regulation: string;
  /** Days to tell the person in writing, with reasons, if you decline. */
  declineDays?: number;
  /** What to tell the person, or check, when declining. */
  declineNote?: string;
  /** Set when anyone the data was shared with has to be told too. */
  tellThirdParties?: { what: string; provision: string };
  /** Set when data needed as evidence must be restricted rather than changed or deleted (s.40(3)). */
  restrictInstead?: true;
}

export const REQUEST_KINDS = {
  access: {
    label: "Access to their data",
    short: "access request",
    days: 7,
    regulation: "reg. 9",
  },
  rectification: {
    label: "Correct their data",
    short: "correction request",
    days: 14,
    regulation: "reg. 10",
    declineDays: 7,
    tellThirdParties: { what: "correction", provision: "s.40(2) of the Data Protection Act" },
    restrictInstead: true,
  },
  erasure: {
    label: "Delete their data",
    short: "erasure request",
    days: 14,
    regulation: "reg. 12",
    declineNote:
      "Erasure can be refused only where you must keep the data: for freedom of expression, a legal obligation, a public-interest task, archiving or research, or a legal claim.",
    tellThirdParties: { what: "erasure", provision: "s.40(2) of the Data Protection Act" },
    restrictInstead: true,
  },
  restriction: {
    label: "Restrict processing",
    short: "restriction request",
    days: 14,
    regulation: "reg. 7",
    declineNote: "Only a manifestly unfounded or excessive request can be declined. Give your reasons in writing.",
    tellThirdParties: { what: "restriction", provision: "reg. 7(3)(c) of the Data Protection (General) Regulations" },
  },
  objection: {
    label: "Object to processing",
    short: "objection",
    days: 14,
    regulation: "reg. 8",
    declineNote:
      "An objection to direct marketing can't be declined. For anything else, give your reasons and tell them they can complain to the Data Commissioner.",
  },
  portability: {
    label: "Move their data to another organisation",
    short: "portability request",
    days: 30,
    regulation: "reg. 11",
    declineDays: 7,
  },
  marketing: {
    label: "Stop sharing for third-party marketing",
    short: "marketing opt-out",
    days: 7,
    regulation: "reg. 18",
  },
  automated: {
    label: "Reconsider an automated decision",
    short: "request to reconsider an automated decision",
    days: null,
    timing: "Respond within a reasonable period. The law gives no number of days (s.35(4) of the Data Protection Act).",
    regulation: "s.35(4) of the Act",
    guidance:
      "Have a person reconsider the decision, or take a new one that isn't based on automated means alone. Take into account anything relevant they've told you, then tell them in writing what you did and the outcome.",
    declineNote: "You have to reconsider any decision taken by automated means alone that has a legal or other significant effect on them. Decline only if this wasn't one, and give your reasons in writing.",
  },
  anonymity: {
    label: "Handle their data anonymously or under a pseudonym",
    short: "anonymity request",
    days: null,
    timing: "Respond as soon as you reasonably can. The law sets no time (reg. 20 of the Data Protection (General) Regulations).",
    regulation: "reg. 20",
    guidance:
      "You may agree if it's in their best interests and they want one of these: not to be identified, to avoid later contact such as marketing, to keep their whereabouts private, to use a service such as counselling or health care without others knowing, to speak in public without being identified, or to lower the risk of identity fraud.",
    declineNote: "Give your reasons in writing.",
  },
} as const satisfies Record<string, RequestKindInfo>;

export type RequestKind = keyof typeof REQUEST_KINDS;
export const REQUEST_KIND_KEYS = Object.keys(REQUEST_KINDS) as RequestKind[];

export const REQUEST_KIND_LABELS = Object.fromEntries(REQUEST_KIND_KEYS.map((k) => [k, REQUEST_KINDS[k].label])) as Record<
  RequestKind,
  string
>;

export const REQUEST_OUTCOMES = {
  completed: "Done as asked",
  restricted: "Restricted instead, as it's needed as evidence",
  declined: "Declined",
} as const;

export type RequestOutcome = keyof typeof REQUEST_OUTCOMES;
export const REQUEST_OUTCOME_KEYS = Object.keys(REQUEST_OUTCOMES) as RequestOutcome[];

/** Whether anyone the data was shared with has been told of a correction, erasure or restriction. */
export const THIRD_PARTY_ANSWERS = {
  told: "Yes, and we've told them all",
  not_told: "Yes, but we couldn't tell them all",
  not_shared: "No, it wasn't shared with anyone",
} as const;

export type ThirdPartyAnswer = keyof typeof THIRD_PARTY_ANSWERS;
export const THIRD_PARTY_ANSWER_KEYS = Object.keys(THIRD_PARTY_ANSWERS) as ThirdPartyAnswer[];

/** Within this many days of the deadline a request counts as due soon. */
export const DUE_SOON_DAYS = 2;

export interface RequestLike {
  kind: RequestKind | string;
  receivedOn: string;
  outcome: RequestOutcome | string | null;
  respondedOn: string | null;
}

export function kindInfo(kind: string): RequestKindInfo {
  return (REQUEST_KINDS as Record<string, RequestKindInfo>)[kind] ?? REQUEST_KINDS.access;
}

/** The last day to respond, as YYYY-MM-DD, or null when the law gives no number of days. */
export function responseDueOn(r: Pick<RequestLike, "kind" | "receivedOn">): string | null {
  const { days } = kindInfo(r.kind);
  return days === null ? null : addDays(r.receivedOn, days);
}

/** Days from today to the deadline (0 on the day, negative once passed), or null without one. */
export function daysToRespond(r: Pick<RequestLike, "kind" | "receivedOn">, today: string): number | null {
  const due = responseDueOn(r);
  return due === null ? null : daysBetween(today, due);
}

export type RequestStatus = "open" | "due_soon" | "overdue" | RequestOutcome;

export function requestStatus(r: RequestLike, today: string): RequestStatus {
  if (r.outcome) return r.outcome as RequestOutcome;
  const left = daysToRespond(r, today);
  if (left === null) return "open";
  if (left < 0) return "overdue";
  return left <= DUE_SOON_DAYS ? "due_soon" : "open";
}

export const REQUEST_STATUS_LABEL: Record<RequestStatus, string> = {
  open: "Response due",
  due_soon: "Due soon",
  overdue: "Overdue",
  completed: "Completed",
  restricted: "Restricted instead",
  declined: "Declined",
};

export function isOpen(status: RequestStatus): boolean {
  return status === "open" || status === "due_soon" || status === "overdue";
}

/** Responded after the deadline. */
export function respondedLate(r: RequestLike): boolean {
  const due = responseDueOn(r);
  return Boolean(r.respondedOn && due && r.respondedOn > due);
}

/**
 * Someone is acting for the data subject, and nothing says what shows they may
 * (s.27 of the Act). Declined requests are left out, as nothing was handed over.
 */
export function authorityUnrecorded(r: Pick<RequestLike, "outcome"> & { representative: string; representativeAuthority: string }): boolean {
  return Boolean(r.representative) && !r.representativeAuthority && r.outcome !== "declined";
}

export interface ThirdPartyLike extends RequestLike {
  /** Null until someone has answered. */
  thirdParties: ThirdPartyAnswer | string | null;
}

export interface RestrictionLike extends RequestLike {
  /** When the person was told it would be lifted. */
  liftToldOn: string | null;
  liftedOn: string | null;
}

/** The response restricted the data, whether or not that's since been lifted. */
export function isRestriction(r: Pick<RequestLike, "kind" | "outcome">): boolean {
  return r.outcome === "restricted" || (r.kind === "restriction" && r.outcome === "completed");
}

export function restrictionInForce(r: RestrictionLike): boolean {
  return isRestriction(r) && !r.liftedOn;
}

/** Lifted, but nothing says the person was told, which s.34(2)(b) asks for beforehand. */
export function liftedUntold(r: RestrictionLike): boolean {
  return isRestriction(r) && Boolean(r.liftedOn) && !r.liftToldOn;
}

/** Told, but only after it was lifted. */
export function liftToldLate(r: RestrictionLike): boolean {
  return Boolean(r.liftedOn && r.liftToldOn && r.liftToldOn > r.liftedOn);
}

interface LiftRecord {
  liftToldOn: string | null;
  liftedOn: string | null;
  liftNotes: string;
}

/**
 * What to store about lifting a restriction when a saved request is edited.
 * `submitted` is null when the form didn't ask, which leaves the record alone.
 * The dates go when the request no longer restricts anything, or when its kind
 * changed and they didn't, as they're about another restriction. The notes stay.
 */
export function liftRecord(before: LiftRecord & Pick<RequestLike, "kind">, now: Pick<RequestLike, "kind" | "outcome">, submitted: LiftRecord | null): LiftRecord {
  const { liftToldOn, liftedOn, liftNotes } = submitted ?? before;
  const stale = now.kind !== before.kind && liftToldOn === before.liftToldOn && liftedOn === before.liftedOn;
  return isRestriction(now) && !stale ? { liftToldOn, liftedOn, liftNotes } : { liftToldOn: null, liftedOn: null, liftNotes };
}

/**
 * A correction, erasure or restriction was made, or the data restricted instead, but nothing says whether the
 * third parties the data was shared with were told. Open requests are left
 * out, as they're already listed as needing a response, and so are declined
 * ones, which leave nothing to pass on.
 */
export function thirdPartiesOutstanding(r: ThirdPartyLike): boolean {
  return Boolean(kindInfo(r.kind).tellThirdParties) && (r.outcome === "completed" || r.outcome === "restricted") && !r.thirdParties;
}

export interface ThirdPartyRecord {
  kind: string;
  outcome: string | null;
  thirdParties: string | null;
  thirdPartiesToldOn: string | null;
  thirdPartiesNotes: string;
}

/**
 * What to store about third parties when a saved request is edited.
 * `submitted` is null when the form didn't ask, which leaves the record alone.
 * Telling someone about one kind of request says nothing about another, so an
 * answer that hasn't changed is cleared when the kind has. So it is when a
 * recorded outcome is removed, or moves to or from restricting the data instead.
 * That the data was never shared stays true. The notes are always kept.
 */
export function thirdPartyRecord(
  before: ThirdPartyRecord,
  { kind, outcome }: Pick<ThirdPartyRecord, "kind" | "outcome">,
  submitted: Omit<ThirdPartyRecord, "kind" | "outcome"> | null,
): Omit<ThirdPartyRecord, "kind" | "outcome"> {
  const { thirdParties, thirdPartiesToldOn, thirdPartiesNotes } = submitted ?? before;
  const cleared = { thirdParties: null, thirdPartiesToldOn: null, thirdPartiesNotes };
  if (!kindInfo(kind).tellThirdParties) return cleared;
  const unchanged = thirdParties === before.thirdParties && thirdPartiesToldOn === before.thirdPartiesToldOn;
  const otherAction = Boolean(before.outcome) && (!outcome || (before.outcome === "restricted") !== (outcome === "restricted"));
  if ((kind !== before.kind || otherAction) && unchanged && thirdParties !== "not_shared") return cleared;
  return { thirdParties, thirdPartiesToldOn, thirdPartiesNotes };
}

/** "3 days left" / "due today" / "2 days overdue". */
export function formatDaysLeft(days: number): string {
  if (days === 0) return "due today";
  const n = Math.abs(days);
  return `${n} day${n === 1 ? "" : "s"} ${days > 0 ? "left" : "overdue"}`;
}

// ---------------------------------------------------------------------------
// Alerts
// ---------------------------------------------------------------------------

export type RequestAlertKind = "due_soon" | "overdue";

/**
 * The alert email to send now, or null: once when the deadline is close, and
 * once when it has passed. As with breach alerts only the most urgent stage
 * goes out, so a request logged late gets the overdue email alone.
 */
export function dueRequestAlert(r: RequestLike, today: string, alreadySent: ReadonlySet<string>): RequestAlertKind | null {
  const status = requestStatus(r, today);
  if (status !== "due_soon" && status !== "overdue") return null;
  return alreadySent.has(status) ? null : status;
}
