import { type FeeBand, type OrgKind, type OrgSize } from "./dpa";

// Whether an organisation has to register with the ODPC. Regulation 4(1) of the
// Data Protection (Registration of Data Controllers and Data Processors)
// Regulations, 2021 requires every data controller and data processor to
// register, subject to reg. 13. Regulation 13(2) exempts one that "(a) has an
// annual turnover of below five million shillings or annual revenue of below
// five million shillings; and (b) has less than ten employees". Turnover means
// the utilised annual budget of a non-profit, and revenue the total income of a
// profit-making one, for the year before registration (reg. 13(1)). The
// exemption doesn't apply to processing for a purpose in the Third Schedule
// (reg. 13(4)). An exempt organisation still has to comply with Parts IV and VI
// of the Act (reg. 13(3)).
//
// The ODPC's FAQ (odpc.go.ke/faqs, read on 1 January 2027) lists more kinds of
// organisation than the Third Schedule that it says aren't exempt. Those get
// an answer of their own, which says where it comes from.
// Plain-language summary; check against the Regulations and current ODPC
// guidance before relying on it.

export const STAFF_BANDS = {
  under_10: "Fewer than 10",
  "10_50": "10 to 50",
  "51_99": "51 to 99",
  "100_plus": "100 or more",
} as const;
export type StaffBand = keyof typeof STAFF_BANDS;

/** Exactly KSh 5 million stands apart: it isn't "below five million", so not exempt, but the medium fee starts at KSh 5,000,001. */
export const TURNOVER_BANDS = {
  under_5m: "Less than KSh 5 million",
  exactly_5m: "Exactly KSh 5 million",
  "5m_50m": "More than KSh 5 million, up to KSh 50 million",
  over_50m: "More than KSh 50 million",
} as const;
export type TurnoverBand = keyof typeof TURNOVER_BANDS;

export const CHECK_ROLES = {
  controller: "Its own, such as managing staff, customers or members",
  processor: "Only other organisations', on their instructions",
  both: "Both",
} as const;
export type CheckRole = keyof typeof CHECK_ROLES;

/** The purposes in the Third Schedule, in its order. */
export const SCHEDULE_PURPOSES = {
  political: "Canvassing for political support",
  crime_prevention: "Preventing crime or prosecuting offenders, including running security CCTV",
  gambling: "Gambling, gaming or betting",
  education: "Running a school, college or other educational institution",
  health: "Health administration or patient care",
  hospitality: "Hospitality, such as a hotel, bar or restaurant (not tour guides)",
  property: "Managing property or selling land",
  financial: "Financial services",
  telecoms: "Running a telecommunications network or service",
  direct_marketing: "A business that is wholly or mainly direct marketing",
  transport: "Transport services, including ride-hailing apps",
  genetic: "Processing genetic data",
} as const;

/** Further work the ODPC's FAQ says isn't exempt, which the Third Schedule doesn't name. */
export const ODPC_PURPOSES = {
  credit_bureau: "Running a credit bureau",
  debt: "Debt administration or factoring",
  insurance: "Insurance",
  retirement: "Administering retirement benefits",
  internet: "Providing internet access",
} as const;

export const CHECK_PURPOSES = { ...SCHEDULE_PURPOSES, ...ODPC_PURPOSES } as const;
export type CheckPurpose = keyof typeof CHECK_PURPOSES;

export interface CheckAnswers {
  kind: OrgKind;
  staff: StaffBand;
  turnover: TurnoverBand;
  role: CheckRole;
  purposes: readonly CheckPurpose[];
}

/**
 * required: the Regulations say to register. odpc_expects: they may exempt it,
 * but the ODPC says organisations like it must register. exempt: neither does.
 */
export type CheckOutcome = "required" | "odpc_expects" | "exempt";

export interface CheckResult {
  outcome: CheckOutcome;
  /** Why, as full sentences. */
  reasons: string[];
  band: FeeBand;
  /** One application, and one fee, for each role (reg. 4(3)). */
  registrations: 1 | 2;
}

const STAFF_TIER: Record<StaffBand, number> = { under_10: 0, "10_50": 0, "51_99": 1, "100_plus": 2 };
const TURNOVER_TIER: Record<TurnoverBand, number> = { under_5m: 0, exactly_5m: 0, "5m_50m": 1, over_50m: 2 };
const TIERS: readonly OrgSize[] = ["micro_small", "medium", "large"];

/**
 * The size band in the Second Schedule. The Schedule doesn't say what happens
 * when staff and turnover point to different bands; the ODPC's FAQ says both
 * have to be met to move up, so the lower one applies.
 */
export function sizeBand(staff: StaffBand, turnover: TurnoverBand): OrgSize {
  return TIERS[Math.min(STAFF_TIER[staff], TURNOVER_TIER[turnover])];
}

/** Lower-cases the first letter, so a label can go inside a sentence. */
const inSentence = (label: string) => label.charAt(0).toLowerCase() + label.slice(1);

export function checkRegistration(a: CheckAnswers): CheckResult {
  const base = {
    band: a.kind === "private" ? sizeBand(a.staff, a.turnover) : a.kind,
    registrations: a.role === "both" ? 2 : 1,
  } as const;
  const named = (from: Record<string, string>) => a.purposes.filter((p) => p in from).map((p) => inSentence(CHECK_PURPOSES[p]));

  const over: string[] = [];
  if (a.staff !== "under_10") over.push("You have 10 or more staff.");
  if (a.turnover !== "under_5m") {
    over.push(a.kind === "private" ? "Your yearly income is KSh 5 million or more." : "Your yearly budget is KSh 5 million or more.");
  }
  const scheduled = named(SCHEDULE_PURPOSES).map((p) => `The Third Schedule names your work, whatever your size: ${p}.`);
  if (over.length + scheduled.length > 0) return { ...base, outcome: "required", reasons: [...over, ...scheduled] };

  const expected = named(ODPC_PURPOSES).map((p) => `The ODPC says this work isn't exempt: ${p}.`);
  if (a.kind === "public") expected.unshift("The ODPC says public bodies must register, whatever their size.");
  if (a.kind === "charity") expected.unshift("The ODPC says charities and religious organisations must register, whatever their size.");
  if (expected.length > 0) return { ...base, outcome: "odpc_expects", reasons: expected };

  return {
    ...base,
    outcome: "exempt",
    reasons: ["You have fewer than 10 staff, your yearly income is less than KSh 5 million, and none of the listed work applies to you."],
  };
}
