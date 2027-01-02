import { daysBetween } from "./dates";

// The written policies and procedures an organisation runs its data protection
// by. Section 41 of the Data Protection Act, 2019 requires appropriate
// technical and organisational measures, and reg. 23 of the Data Protection
// (General) Regulations, 2021 says a controller or processor develops,
// publishes and regularly updates a policy on how it handles personal data. A
// register of what exists, who approved it and when it is next reviewed is how
// an organisation shows the documents are real and kept up. Plain-language
// summary; check against current ODPC guidance before relying on it.

export const POLICY_KINDS = {
  data_protection: "Data protection policy",
  retention: "Retention and disposal schedule",
  breach: "Breach response plan",
  requests: "Procedure for data subject requests",
  security: "Information security policy",
  other: "Another policy or procedure",
} as const;

export type PolicyKind = keyof typeof POLICY_KINDS;
export const POLICY_KIND_KEYS = Object.keys(POLICY_KINDS) as PolicyKind[];

export interface PolicyLike {
  approvedOn: string | null;
  reviewOn: string | null;
}

export type PolicyStatus = "draft" | "review_due" | "in_place";

/** Where a policy stands. It is a draft until approved, and a review date that has arrived counts as due. */
export function policyStatus(p: PolicyLike, today: string): PolicyStatus {
  if (!p.approvedOn) return "draft";
  return p.reviewOn && p.reviewOn <= today ? "review_due" : "in_place";
}

export const POLICY_STATUS_LABEL: Record<PolicyStatus, string> = {
  draft: "Not approved",
  review_due: "Review due",
  in_place: "In place",
};

/** Days from today to the review (negative once passed), or null for a draft or when none is set. */
export function daysToPolicyReview(p: PolicyLike, today: string): number | null {
  return p.approvedOn && p.reviewOn ? daysBetween(today, p.reviewOn) : null;
}

/** The named kinds with no policy on record, in the order they are listed. */
export function missingKinds(policies: { kind: string }[]): PolicyKind[] {
  const held = new Set(policies.map((p) => p.kind));
  return POLICY_KIND_KEYS.filter((k) => k !== "other" && !held.has(k));
}

/**
 * What a data protection policy covers: the particulars reg. 23(2) says it may
 * include, and what the ODPC's 2026 guidance note on data protection policies
 * calls its minimum. Neither is a requirement of the law, which only says the
 * policy exists, is published and is kept up to date.
 */
export const POLICY_TOPICS = {
  principles: "The principles you follow when you use personal data",
  lawful_basis: "The lawful purposes you use personal data for",
  data_held: "What personal data you collect and hold, and how it's managed from collection to disposal",
  roles: "Who is responsible for what: management, the data protection officer and staff",
  rights: "How people can see their data and use their other rights, and who to ask",
  complaints: "How you handle complaints about personal data, including telling people they can go to the Data Commissioner",
  security: "How personal data is kept safe",
  breaches: "What happens when there is a breach: who is told, and how soon",
  retention: "How long you keep personal data, and how it is disposed of",
  vendors: "How you choose suppliers that handle personal data, and the contracts they sign",
  commercial_use: "Whether personal data may be used for commercial purposes, and when",
  sharing: "When you share personal data with other organisations, and the agreements behind it",
  transfers: "When personal data leaves Kenya, and the safeguards for it",
  children: "How you collect and protect data about children and vulnerable people, and who can act for them",
  training: "How staff are trained",
  dpias: "When you do a data protection impact assessment, and how data protection is audited",
  monitoring: "How you check the policy is followed",
} as const;

export type PolicyTopic = keyof typeof POLICY_TOPICS;
export const POLICY_TOPIC_KEYS = Object.keys(POLICY_TOPICS) as PolicyTopic[];

/** The topics a data protection policy isn't recorded as covering. None for any other document. */
export function uncoveredTopics(p: { kind: string; topics: string[] }): PolicyTopic[] {
  return p.kind === "data_protection" ? POLICY_TOPIC_KEYS.filter((k) => !p.topics.includes(k)) : [];
}

export interface PolicyPublication {
  kind: string;
  approvedOn: string | null;
  publishedOn: string | null;
}

export type PublicationIssue = "unpublished" | "outdated";

/**
 * Whether the approved data protection policy has been published, which reg.
 * 23(1) asks for. One published before the latest approval is an older
 * version. Null for a draft, and for documents the regulation doesn't name.
 */
export function publicationIssue(p: PolicyPublication): PublicationIssue | null {
  if (p.kind !== "data_protection" || !p.approvedOn) return null;
  if (!p.publishedOn) return "unpublished";
  return p.publishedOn < p.approvedOn ? "outdated" : null;
}

export interface PolicyGapInput extends PolicyPublication {
  approvedBy: string;
  reviewOn: string | null;
  owner: string;
  location: string;
  communicated: string;
}

/** What the record still needs before it shows the policy is in force. */
export function policyGaps(p: PolicyGapInput): string[] {
  const gaps: string[] = [];
  if (!p.approvedOn) gaps.push("Have it approved, and record the date. Until then it is a draft.");
  if (!p.approvedBy) gaps.push("Say who approved it, such as the board or the head of the organisation.");
  if (!p.owner) gaps.push("Say who is responsible for keeping it up to date.");
  if (!p.location) gaps.push("Say where the document is kept, so it can be produced when asked for.");
  if (!p.communicated) gaps.push("Record how staff were told about it. A policy nobody has read protects no one.");
  const publication = publicationIssue(p);
  if (publication === "unpublished") gaps.push("Publish it, and record when and where. Regulation 23(1) says a data protection policy is published.");
  if (publication === "outdated") gaps.push("It was last published before the latest approval. Publish the new version, and record when.");
  if (p.approvedOn && !p.reviewOn) gaps.push("Set a date to review it.");
  return gaps;
}
