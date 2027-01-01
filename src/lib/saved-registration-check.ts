import { z } from "zod";
import { addMonths } from "./dates";
import type { OrgKind } from "./dpa";
import {
  CHECK_PURPOSES,
  CHECK_ROLES,
  checkRegistration,
  STAFF_BANDS,
  TURNOVER_BANDS,
  type CheckPurpose,
  type CheckResult,
  type CheckRole,
  type StaffBand,
  type TurnoverBand,
} from "./registration-check";

/** Regulation 13(1) goes by last year's turnover or revenue, so an answer is good for a year. */
export const CHECK_VALID_MONTHS = 12;

const keys = <K extends string>(labels: Record<K, string>) => Object.keys(labels) as [K, ...K[]];

/**
 * The answers as saved. The organisation's type isn't among them: it's kept in
 * Settings, and the result follows it when it changes there.
 */
export const savedAnswersSchema = z.object({
  staff: z.enum(keys<StaffBand>(STAFF_BANDS), { error: "Choose how many staff it has." }),
  turnover: z.enum(keys<TurnoverBand>(TURNOVER_BANDS), { error: "Choose its income." }),
  role: z.enum(keys<CheckRole>(CHECK_ROLES), { error: "Choose whose purposes it uses data for." }),
  purposes: z.array(z.enum(keys<CheckPurpose>(CHECK_PURPOSES), { error: "Tick what applies, or “None of these” on its own." })),
});
export type SavedAnswers = z.infer<typeof savedAnswersSchema>;

export interface CheckedOrg {
  kind: string;
  registrationCheck: unknown;
  registrationCheckedOn: string | null;
}

export interface SavedCheck {
  answers: SavedAnswers;
  result: CheckResult;
  checkedOn: string;
  /** Over a year old, so its income, and maybe its staff, need looking at again. */
  outOfDate: boolean;
  /** Found exempt, recently enough to rely on: the organisation isn't asked to register. */
  exempt: boolean;
}

/** The organisation's saved check, or null if it hasn't done one (or its answers can no longer be read). */
export function savedCheck(org: CheckedOrg, today: string): SavedCheck | null {
  const answers = savedAnswersSchema.safeParse(org.registrationCheck);
  if (!answers.success || !org.registrationCheckedOn) return null;
  const result = checkRegistration({ ...answers.data, kind: org.kind as OrgKind });
  const outOfDate = today > addMonths(org.registrationCheckedOn, CHECK_VALID_MONTHS);
  return { answers: answers.data, result, checkedOn: org.registrationCheckedOn, outOfDate, exempt: result.outcome === "exempt" && !outOfDate };
}

/** The dashboard's next step for an organisation with no registration recorded, or null when it has none to take. */
export function registrationTodo(check: SavedCheck | null): { text: string; href: string } | null {
  if (!check) return { text: "Add your ODPC registration, or check whether you need one", href: "/registrations" };
  if (check.exempt) return null;
  if (check.outOfDate) return { text: "Check again whether you have to register with the ODPC", href: "/registrations/check" };
  return { text: "Register with the ODPC, then record the date you applied", href: "/registrations/new" };
}
