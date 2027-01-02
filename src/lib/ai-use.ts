// Processing that uses artificial intelligence. Neither the Data Protection Act,
// 2019 nor its Regulations mention AI by name. The ODPC's Guidance Note on
// Artificial Intelligence (November 2026) says how it reads them: keep an
// inventory of the AI in use, including AI that is a feature of wider software,
// with its purpose, risk, data sources, provider, human review and the date it
// was last assessed; tell people about it in the privacy notice; know where the
// training data came from; and, for high-risk uses, do a DPIA, assess the
// system at least once a year and review the DPIA as often.
// This is guidance rather than law. Plain-language summary; check against the
// guidance note before relying on it.

import { addMonths, formatDate } from "./dates";

export const AI_PROVISION = "ODPC Guidance Note on Artificial Intelligence, November 2026";

export const AI_RISKS = {
  high: "High risk",
  lower: "Not high risk",
} as const;

export type AiRisk = keyof typeof AI_RISKS;
export const AI_RISK_KEYS = Object.keys(AI_RISKS) as AiRisk[];

/** The guidance note's criteria. Meeting any one of them makes a use of AI high risk. */
export const AI_HIGH_RISK_CRITERIA = [
  "It decides, or strongly influences, whether someone gets credit, insurance, a job, education, housing, healthcare, social protection or another essential service",
  "A public body, or a private one doing a public job, uses it in a way that affects people's rights or what they're entitled to",
  "It uses sensitive personal data, or works out sensitive things about people",
  "It uses data about children or other people at heightened risk",
  "It identifies or sorts people by their biometrics, or works out their emotions",
  "It systematically monitors a public place, a workplace or a school",
  "It works at such a scale, or so automatically, that a mistake would affect many people before anyone noticed",
  "It acts on its own in ways that are hard or impossible to undo",
] as const;

/** Months within which a high-risk use, and its DPIA, should be looked at again. */
export const AI_REVIEW_MONTHS = 12;

export interface AiUseLike {
  name: string;
  /** Null until someone says. Only a controller has a privacy notice for the activity. */
  role?: "controller" | "processor" | string | null;
  usesAi: boolean;
  /** Which AI, what it does here and who provides it. */
  aiSystem: string;
  /** Null until someone decides. */
  aiRisk: AiRisk | string | null;
  /** What people are told. */
  aiNotice: string;
  /** Where the training data came from. */
  aiTrainingData: string;
  /** Who checks what it produces, and when. */
  aiReviewer: string;
  aiAssessedOn: string | null;
  sensitiveCategories: string[];
  involvesChildren: boolean;
  vulnerableGroups: boolean;
}

export type AiUseIssue = "no_system" | "no_risk" | "risk_too_low" | "no_notice" | "no_training_data" | "no_reviewer" | "not_assessed" | "assessment_due";

/** Whether the activity's own answers meet one of the guidance note's high-risk criteria. */
const meetsHighRiskCriteria = (a: AiUseLike) => a.sensitiveCategories.length > 0 || a.involvesChildren || a.vulnerableGroups;

/** When a high-risk use should next be assessed, or null for any other. */
export function aiAssessmentDue(a: Pick<AiUseLike, "usesAi" | "aiRisk" | "aiAssessedOn">): string | null {
  return a.usesAi && a.aiRisk === "high" && a.aiAssessedOn ? addMonths(a.aiAssessedOn, AI_REVIEW_MONTHS) : null;
}

/** What the record still needs. None when the activity doesn't use AI. */
export function aiUseIssues(a: AiUseLike, today: string): AiUseIssue[] {
  if (!a.usesAi) return [];
  const issues: AiUseIssue[] = [];
  if (!a.aiSystem.trim()) issues.push("no_system");
  if (!a.aiRisk) issues.push("no_risk");
  else if (a.aiRisk !== "high" && meetsHighRiskCriteria(a)) issues.push("risk_too_low");
  if (a.role !== "processor" && !a.aiNotice.trim()) issues.push("no_notice");
  if (!a.aiTrainingData.trim()) issues.push("no_training_data");
  if (!a.aiReviewer.trim()) issues.push("no_reviewer");
  const due = aiAssessmentDue(a);
  if (!a.aiAssessedOn) issues.push("not_assessed");
  else if (due && due <= today) issues.push("assessment_due");
  return issues;
}

/** What to do about an issue, as the activity's page lists it. */
export const AI_USE_GAP: Record<AiUseIssue, string> = {
  no_system: "Say which AI is used, what it does here and who provides it, even if it's a feature of software you bought.",
  no_risk: "Decide whether this use is high risk. The criteria are below, and meeting one is enough.",
  risk_too_low:
    "This is marked as not high risk, but the activity involves sensitive personal data, children or vulnerable groups, which the guidance counts as high risk. Change the answer, or change those if they're wrong.",
  no_notice: "Say what people are told about the AI. The privacy notice uses it.",
  no_training_data: "Say where the data the AI was trained on came from. If the provider trained it, ask them and keep their answer.",
  no_reviewer: "Say who checks what the AI produces, and at what point.",
  not_assessed: "Check that the AI works as it should and treats people fairly, and record when you did.",
  assessment_due: "It's been a year since this high-risk use was last assessed. Assess it again and update the date.",
};

const TODO_PART: Record<AiUseIssue, string> = {
  no_system: "say which AI it is",
  no_risk: "decide whether it's high risk",
  risk_too_low: "look again at whether it's high risk",
  no_notice: "say what people are told",
  no_training_data: "say where the training data came from",
  no_reviewer: "say who checks the results",
  not_assessed: "record when it was assessed",
  assessment_due: "assess it again",
};

/** The issues as one next step on the dashboard. */
export function aiUseTodo(a: Pick<AiUseLike, "name">, issues: AiUseIssue[]): string {
  return `For the AI used in ${a.name}, ${joinAnd(issues.map((i) => TODO_PART[i]))}`;
}

const FINDING_PART: Partial<Record<AiUseIssue, string>> = {
  no_system: "which AI it is or who provides it",
  no_risk: "whether it's high risk",
  no_notice: "what people are told",
  no_training_data: "where the training data came from",
  no_reviewer: "who checks the results",
  not_assessed: "when it was last assessed",
};

/** The same issues as the compliance report states them. */
export function aiUseFinding(a: Pick<AiUseLike, "name" | "aiAssessedOn">, issues: AiUseIssue[]): string {
  const missing = issues.flatMap((i) => FINDING_PART[i] ?? []);
  return [
    missing.length > 0 && `${a.name} uses AI, and the record doesn't say ${joinAnd(missing)}.`,
    issues.includes("risk_too_low") &&
      `The AI used in ${a.name} is marked as not high risk, but the activity involves sensitive personal data, children or vulnerable groups.`,
    issues.includes("assessment_due") && `The high-risk AI used in ${a.name} was last assessed on ${formatDate(a.aiAssessedOn)}, a year or more ago.`,
  ]
    .filter(Boolean)
    .join(" ");
}

function joinAnd(parts: string[]): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** The activities that use AI and have something missing, with what. */
export function activitiesWithAiUseIssues<A extends AiUseLike>(activities: A[], today: string): { activity: A; issues: AiUseIssue[] }[] {
  return activities.map((activity) => ({ activity, issues: aiUseIssues(activity, today) })).filter((x) => x.issues.length > 0);
}

/**
 * Whether the DPIA of an activity with a high-risk use of AI goes more than a
 * year between its last review, or its approval if it hasn't had one, and its
 * next. A draft isn't in force yet.
 */
export function aiDpiaReviewTooLate(a: Pick<AiUseLike, "usesAi" | "aiRisk">, d: { approvedOn: string | null; reviewedOn: string | null; reviewOn: string | null }): boolean {
  if (!a.usesAi || a.aiRisk !== "high" || !d.approvedOn) return false;
  return !d.reviewOn || d.reviewOn > addMonths(d.reviewedOn ?? d.approvedOn, AI_REVIEW_MONTHS);
}

/** What a person is told about the AI in the privacy notice, or null when none is used. */
export function aiUseNotice(a: Pick<AiUseLike, "usesAi" | "aiNotice">): string | null {
  if (!a.usesAi) return null;
  return a.aiNotice.trim() || "We use artificial intelligence (AI) to help with this.";
}

/** What the guidance note asks the privacy notice to say. */
export const AI_NOTICE_CONTENTS = [
  "that AI is used, and on what kinds of data",
  "what it produces, the main things that affect the result, and what that means for the person",
  "what it's known to get wrong",
  "whether and when a person checks the result, and how to ask for that",
  "if they're dealing with an AI rather than a person, or seeing content an AI made",
] as const;

/** What the guidance note asks of a use of AI, as a checklist on the activity's page. */
export const AI_USE_CHECKLIST = [
  "A named senior person is accountable for each AI system",
  `The privacy notice says: ${AI_NOTICE_CONTENTS.join("; ")}`,
  "For each set of training data you keep its source, when you got it, the licence or contract terms and the lawful basis, for as long as the AI is used",
  "There's a contract with the AI's provider covering the personal data it handles, and any transfer outside Kenya is recorded",
  "High-risk uses have a DPIA before they start, a person who can change the result, and an independent check before launch and every year",
  "The risk and the DPIA are looked at again before a change that matters, such as retraining, a new purpose, a new provider or a new group of people, and after an incident",
  "Your registration with the ODPC covers what the AI does",
  "Staff know which outside AI tools they may use, and not to put personal data in any other",
] as const;
