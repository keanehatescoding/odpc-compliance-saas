import { daysBetween } from "./dates";

// A transfer of personal data out of Kenya: who receives it, where, and what
// makes it lawful. Section 48 of the Data Protection Act, 2019 allows a
// controller or processor to send personal data to another country only with
// proof of appropriate safeguards (which can be that the country's own data
// protection law is commensurate with Kenya's), or where the transfer is
// necessary for one of the reasons the section lists. The Data Protection
// (General) Regulations, 2021 add the person's explicit consent, given after
// being told the risks, where none of those applies. Section 49 says
// sensitive personal data leaves Kenya only with the person's consent and
// confirmed safeguards, and lets the Data Commissioner ask whoever transfers
// data to demonstrate that the safeguards work. Regulation 47 makes it a
// condition of every transfer that the data isn't passed on to another country
// without the authorisation of whoever sent it, or of a competent authority for
// law enforcement. The ODPC's 2026 guidance note on cross-border transfers
// adds a transfer impact assessment, where applicable, and checks on cloud
// providers; neither is in the law. Plain-language summary; check
// against current ODPC guidance before relying on it.

export const TRANSFER_BASES = {
  pending: "Not decided yet",
  adequacy: "The country's law protects personal data as Kenya's does",
  safeguards: "Appropriate safeguards, such as contract clauses",
  necessity: "Necessary for a reason the Act lists",
  consent: "The person's explicit consent",
} as const;

export type TransferBasis = keyof typeof TRANSFER_BASES;
export const TRANSFER_BASIS_KEYS = Object.keys(TRANSFER_BASES) as TransferBasis[];

/** What the record should say about the basis it gives. */
export const TRANSFER_BASIS_DETAIL: Record<Exclude<TransferBasis, "pending">, string> = {
  adequacy: "Name the country's data protection law or the Data Commissioner's decision that recognises it, and how you checked.",
  safeguards: "Say what the safeguards are: the contract clauses, binding corporate rules or other agreement that binds whoever receives the data.",
  necessity:
    "Say which reason applies and why the transfer is needed for it: a contract with the person or in their interest, the public interest, a legal claim, someone's vital interests, or a compelling legitimate interest of yours.",
  consent: "Say how people are asked, and what they are told about the risks of their data leaving Kenya.",
};

export interface TransferLike {
  countries: string;
  basis: string;
  basisDetail: string;
  reviewOn: string | null;
}

export type TransferStatus = "incomplete" | "review_due" | "in_place";

/**
 * Whether the record shows what the transfer relies on. It needs the
 * destination, a basis and what that basis rests on, and a review date that
 * has arrived counts as due.
 */
export function transferStatus(t: TransferLike, today: string): TransferStatus {
  if (!t.countries || t.basis === "pending" || !t.basisDetail) return "incomplete";
  return t.reviewOn && t.reviewOn <= today ? "review_due" : "in_place";
}

export const TRANSFER_STATUS_LABEL: Record<TransferStatus, string> = {
  incomplete: "Not finished",
  review_due: "Review due",
  in_place: "In place",
};

/** Days from today to the review (negative once passed), or null when none is set. */
export function daysToTransferReview(t: TransferLike, today: string): number | null {
  return t.reviewOn ? daysBetween(today, t.reviewOn) : null;
}

/** What the ODPC's guidance on transfers suggests checking about a cloud provider. */
export const CLOUD_CHECKS = [
  "A data processing agreement is signed, and you have looked at the other companies the provider uses",
  "Data is encrypted while it's sent and while it's stored",
  "Access is limited to the people who need it, with multi-factor authentication",
  "Logging is on, and someone looks at the logs",
  "Backups are kept, including a copy offline",
  "Data is anonymised where the work allows it",
  "Retention periods are set, and data is deleted when they end or the service stops",
  "A DPIA covers the service, and staff are trained to use it",
  "Someone watches for changes to the provider's terms, locations and suppliers",
] as const;

/** What a transfer record should show, as a checklist for whoever writes or reviews one. */
export const TRANSFER_TEST = [
  "Who receives the data and in which countries, including where a cloud or software supplier stores it and where its support staff reach it from",
  "Only the data the recipient needs is sent",
  "The basis: the country's law protects personal data as Kenya's does, appropriate safeguards bind the recipient, the transfer is necessary for a reason section 48 lists, or the person explicitly consented after being told the risks",
  "Safeguards are in writing and bind the recipient: what it may do with the data, how it secures it, and that it tells you of a breach",
  "For safeguards, the Regulations also count a country that has ratified the African Union's Malabo Convention, one with a reciprocal data protection agreement with Kenya, and binding corporate rules within a group of companies (reg. 42). The ODPC says ratifying the Convention doesn't approve a transfer by itself",
  "The recipient may not pass the data on to another country without your authorisation (reg. 47). The ODPC's guidance asks for that authorisation in writing for each new recipient, who is bound by the same terms",
  "The agreement can also let you check the recipient's systems and name the countries the data may go to (reg. 48). This is optional",
  "When you rely on safeguards, a record of the date and time of the transfer, the recipient, the reason and the data sent, which the Data Commissioner can ask for (reg. 41(2))",
  "A transfer impact assessment where it applies, above all when the country's law is weaker than Kenya's: the law there, and the organisational and technical measures that make up for it (ODPC guidance)",
  "Sensitive personal data, such as health, biometric or family details, leaves Kenya only with the person's consent as well (section 49)",
  "You can produce the proof. The Data Commissioner can ask you to show the safeguards work, and can suspend or stop a transfer",
  "The privacy notice tells people their data goes abroad and how it is protected",
] as const;

export interface TransferGapInput {
  countries: string;
  dataSent: string;
  basis: string;
  basisDetail: string;
  subjectConsent: string;
  evidence: string;
  onwardTerms: string;
}

export interface TransferActivity {
  name: string;
  crossBorder: boolean;
  sensitiveCategories: string[];
}

/** Whether sensitive personal data is going abroad without the consent section 49 asks for. */
export function needsSubjectConsent(t: { subjectConsent: string }, activity: { sensitiveCategories: string[] } | null | undefined): boolean {
  return !!activity && activity.sensitiveCategories.length > 0 && !t.subjectConsent;
}

/**
 * What the record still needs before it shows the transfer is lawful.
 * `activity` is the RoPA activity it is for, or null when there is none.
 */
export function transferGaps(t: TransferGapInput, activity: TransferActivity | null): string[] {
  const gaps: string[] = [];
  if (!t.countries) gaps.push("Say which country or countries the data goes to.");
  if (!t.dataSent) gaps.push("Say what personal data is sent.");
  if (t.basis === "pending") {
    gaps.push("Record what the transfer relies on. Section 48 of the Act allows one only with appropriate safeguards or where it is necessary.");
  } else {
    if (!t.basisDetail) gaps.push(TRANSFER_BASIS_DETAIL[t.basis as Exclude<TransferBasis, "pending">] ?? "Say what the basis rests on.");
    if (!t.evidence) {
      gaps.push("Say where the proof is kept, such as the signed agreement. The Data Commissioner can ask you to demonstrate the safeguards (section 49).");
    }
  }
  if (!t.onwardTerms) {
    gaps.push("Say how the recipient is kept from passing the data on to another country without your authorisation. Regulation 47 makes that a condition of the transfer.");
  }
  if (!activity) {
    gaps.push("Link the processing activity this transfer is part of.");
  } else {
    if (needsSubjectConsent(t, activity)) {
      gaps.push(
        `${activity.name} involves sensitive personal data (${activity.sensitiveCategories.join(", ")}). Section 49 of the Act lets it leave Kenya only with the person's consent: record how you get it.`,
      );
    }
    if (!activity.crossBorder) {
      gaps.push(`Your RoPA doesn't say ${activity.name} sends data outside Kenya. Update whichever is wrong.`);
    }
  }
  return gaps;
}

/**
 * The status shown for a record. One with something missing isn't finished,
 * whatever its dates say, so it reads the same wherever it's listed.
 */
export function shownTransferStatus(t: TransferLike & TransferGapInput, activity: TransferActivity | null, today: string): TransferStatus {
  return transferGaps(t, activity).length > 0 ? "incomplete" : transferStatus(t, today);
}

/** What the ODPC's guidance suggests adding. The law doesn't ask for these, so they don't leave a record unfinished. */
export function transferSuggestions(t: { impactAssessedOn: string | null; cloudProvider: boolean; cloudChecks: string }): string[] {
  const suggestions: string[] = [];
  if (!t.impactAssessedOn) {
    suggestions.push("Assess the risks of the transfer: the country's law, and the organisational and technical measures that protect the data there. It matters most where the law is weaker than Kenya's.");
  }
  if (t.cloudProvider && !t.cloudChecks) suggestions.push("Record what you checked about the cloud provider, such as encryption, access, logging and backups.");
  return suggestions;
}

/** The activities that send data outside Kenya but have no transfer record behind them. */
export function activitiesWithoutTransfer<A extends { id: string; crossBorder: boolean }>(activities: A[], transfers: { activityId: string | null }[]): A[] {
  const covered = new Set(transfers.map((t) => t.activityId));
  return activities.filter((a) => a.crossBorder && !covered.has(a.id));
}

const words = (name: string) => ` ${name.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/** Whether two records name the same recipient, allowing for a longer form of the name ("Acme" and "Acme Ltd"). */
function sameRecipient(a: string, b: string): boolean {
  const [x, y] = [words(a), words(b)];
  return x.trim() !== "" && y.trim() !== "" && (x.includes(y) || y.includes(x));
}

/**
 * The recipients abroad that no transfer record names, among the records for
 * `activities`. A record for one recipient doesn't show what sending data to
 * another relies on. Empty when none of the activities is marked as sending
 * data abroad, since that is the first thing to put right.
 */
export function recipientsWithoutTransfer<R extends { name: string; outsideKenya: boolean }>(
  recipients: R[],
  activities: { id: string; crossBorder: boolean }[],
  transfers: { activityId: string | null; recipient: string }[],
): R[] {
  const sending = new Set(activities.filter((a) => a.crossBorder).map((a) => a.id));
  if (sending.size === 0) return [];
  const named = transfers.filter((t) => t.activityId && sending.has(t.activityId));
  return recipients.filter((r) => r.outsideKenya && !named.some((t) => sameRecipient(t.recipient, r.name)));
}
