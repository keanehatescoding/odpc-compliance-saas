import { daysBetween } from "./dates";

// The outside organisations that handle personal data for this one. Under
// s.42(2) of the Data Protection Act, 2019 a controller using a processor
// must choose one that gives sufficient guarantees about its security
// measures, and the two must have a written contract saying the processor
// acts only on the controller's instructions and is bound by the controller's
// obligations. Regulation 24 of the Data Protection (General) Regulations, 2021
// lists the particulars that contract includes, and regulation 25 has the
// processor get the controller's authorisation before it brings in anyone else.
// Plain-language summary; check against current ODPC guidance before relying
// on it.

export interface ProcessorLike {
  contractSignedOn: string | null;
  contractReviewOn: string | null;
}

export type ProcessorStatus = "no_contract" | "review_due" | "in_place";

/** Where the written contract stands. A review date that has arrived counts as due. */
export function processorStatus(p: ProcessorLike, today: string): ProcessorStatus {
  if (!p.contractSignedOn) return "no_contract";
  return p.contractReviewOn && p.contractReviewOn <= today ? "review_due" : "in_place";
}

export const PROCESSOR_STATUS_LABEL: Record<ProcessorStatus, string> = {
  no_contract: "No written contract",
  review_due: "Review due",
  in_place: "Contract in place",
};

/** Days from today to the contract review (negative once passed), or null when none is set. */
export function daysToReview(p: ProcessorLike, today: string): number | null {
  return p.contractSignedOn && p.contractReviewOn ? daysBetween(today, p.contractReviewOn) : null;
}

/** What a contract with a processor must cover, as a checklist for whoever drafts or reviews it. */
export const CONTRACT_TERMS = [
  { term: "What the processing covers, and how long it lasts", basis: "reg. 24(2)(a)" },
  { term: "What they do with the data, and why", basis: "reg. 24(2)(a)" },
  { term: "The types of personal data, and whose data it is", basis: "reg. 24(2)(a)" },
  { term: "Your obligations and rights as the controller", basis: "reg. 24(2)(a)" },
  { term: "Your instructions, and that they act only on them", basis: "s.42(2)(b), reg. 24(2)(b)" },
  { term: "They are bound by the same data protection obligations as you", basis: "s.42(2)(b)" },
  { term: "They get a commitment of confidentiality from everyone they let handle the data, staff included", basis: "reg. 24(2)(c)" },
  { term: "The technical and organisational measures they take to keep the data secure", basis: "reg. 24(2)(d)" },
  { term: "They tell you about a breach without delay, and where practicable within 48 hours of becoming aware", basis: "s.43(3)" },
  {
    term: "They bring in someone else only with your authorisation beforehand, under a contract with these same particulars, and stay liable to you for them",
    basis: "reg. 25",
  },
  { term: "They permanently delete or return all the data when the contract ends, whichever you decide", basis: "reg. 24(2)(e)" },
  { term: "You can audit and inspect how they handle the data", basis: "reg. 24(2)(f)" },
] as const;

export interface ProcessorGapInput {
  contractSignedOn: string | null;
  guarantees: string;
  location: string;
  outsideKenya: boolean;
}

/**
 * What the record still needs before it shows the processor was properly
 * engaged. `activities` are the RoPA activities linked to it.
 */
export function processorGaps(p: ProcessorGapInput, activities: { name: string; crossBorder: boolean }[]): string[] {
  const gaps: string[] = [];
  if (!p.contractSignedOn) gaps.push("Sign a written contract with them. Section 42 of the Act requires one before they handle personal data for you.");
  if (!p.guarantees) gaps.push("Record how you checked that they keep the data secure.");
  if (activities.length === 0) gaps.push("Link the processing activities whose data they handle.");
  if (p.outsideKenya) {
    if (!p.location) gaps.push("Say which country they hold the data in.");
    const untransferred = activities.filter((a) => !a.crossBorder);
    if (untransferred.length > 0) {
      gaps.push(
        `They hold data outside Kenya, but your RoPA doesn't record a transfer for: ${untransferred.map((a) => a.name).join(", ")}.`,
      );
    }
  }
  return gaps;
}

export interface SubProcessorLike {
  name: string;
  location: string;
  outsideKenya: boolean;
  authorisedOn: string | null;
  sameTerms: boolean;
}

/**
 * What a sub-processor's record still needs, under reg. 25. `activities` are
 * the RoPA activities linked to the processor that uses it.
 */
export function subProcessorGaps(s: SubProcessorLike, processorName: string, activities: { name: string; crossBorder: boolean }[]): string[] {
  const gaps: string[] = [];
  if (!s.authorisedOn) gaps.push(`Decide whether ${processorName} may use them. They need your authorisation before passing on any data.`);
  if (!s.sameTerms) gaps.push(`Ask ${processorName} to confirm that their contract with ${s.name} has the same terms as yours.`);
  if (s.outsideKenya) {
    if (!s.location) gaps.push("Say which country they hold the data in.");
    const untransferred = activities.filter((a) => !a.crossBorder);
    if (untransferred.length > 0) {
      gaps.push(`They hold data outside Kenya, but your RoPA doesn't record a transfer for: ${untransferred.map((a) => a.name).join(", ")}.`);
    }
  }
  return gaps;
}
