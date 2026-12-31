import { z } from "zod";
import { isIsoDate, todayInKenya } from "./dates";
import {
  approvalBlockers,
  consultationRequired,
  defaultReviewDate,
  LIKELIHOOD_KEYS,
  RISK_FIELDS,
  riskErrorKey,
  reviewOnAfterEdit,
  SEVERITY_KEYS,
  type DpiaLike,
  type Likelihood,
  type RiskInput,
  type Severity,
} from "./dpia";

// Parses the DPIA form. Kept apart from ./dpia so client components can use
// the DPIA constants without pulling zod into the bundle.

const text = (max: number) => z.string().trim().max(max).default("");

const optionalDate = z
  .string()
  .trim()
  .default("")
  .transform((v) => v || null)
  .refine((v) => v === null || isIsoDate(v), { error: "Enter a valid date." });

const likelihood = z.enum(LIKELIHOOD_KEYS as [Likelihood, ...Likelihood[]], { error: "Choose a likelihood." });
const severity = z.enum(SEVERITY_KEYS as [Severity, ...Severity[]], { error: "Choose a severity." });

const riskRow = z.object({
  description: text(2000),
  likelihood,
  severity,
  mitigation: text(5000),
  residualLikelihood: likelihood,
  residualSeverity: severity,
});

/** Blank rows are the spare ones the form offers for adding risks. */
const filledRows = (rows: RiskInput[]) => rows.filter((r) => r.description);

/**
 * The review date the submission will save. A blank one defaults to 12 months
 * after approval; on an edit, only an untouched default follows a corrected
 * approval date, so an explicitly re-entered date is kept even when unchanged.
 */
function effectiveReviewOn(
  v: Pick<DpiaLike, "approvedOn" | "reviewOn">,
  before: Pick<DpiaLike, "approvedOn" | "reviewOn"> | undefined,
  reviewOnEdited: boolean,
): string | null {
  const reviewOn = v.reviewOn ?? (v.approvedOn ? defaultReviewDate(v.approvedOn) : null);
  return before ? reviewOnAfterEdit(before, { approvedOn: v.approvedOn, reviewOn }, reviewOnEdited) : reviewOn;
}

export function dpiaFormSchema(
  today: string,
  before?: Pick<DpiaLike, "approvedOn" | "reviewOn">,
  reviewOnEdited = false,
) {
  return z
    .object({
      title: z.string().trim().min(3, { error: "Give the DPIA a title." }).max(200),
      description: text(10000),
      purposes: text(5000),
      necessity: text(10000),
      consultation: text(5000),
      conclusion: text(5000),
      assessor: text(500),
      approvedBy: text(500),
      approvedOn: optionalDate,
      reviewOn: optionalDate,
      odpcConsultedOn: optionalDate,
      odpcRepliedOn: optionalDate,
      odpcReply: text(5000),
      rows: z.array(riskRow).max(50, { error: "A DPIA can list up to 50 risks." }),
    })
    // One refinement for every cross-field rule: zod skips later refinements
    // and transforms once one fails, and all errors should show on the first submit.
    .superRefine((v, ctx) => {
      const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
      v.rows.forEach((r, i) => {
        if (!r.description && r.mitigation) issue(riskErrorKey(i), "Describe the risk these measures address.");
      });
      // Field values that failed their own check are still present, so only
      // run the date rules on a valid one.
      if (v.approvedOn && isIsoDate(v.approvedOn)) {
        if (v.approvedOn > today) issue("approvedOn", "This can't be in the future. Leave it blank until the DPIA is approved.");
        for (const message of approvalBlockers({ ...v, risks: filledRows(v.rows) })) issue("approvedOn", message);
        const reviewOn = effectiveReviewOn(v, before, reviewOnEdited);
        if (reviewOn && reviewOn <= v.approvedOn) issue("reviewOn", "The review date must be after the approval date.");
      }
      if (v.odpcConsultedOn && isIsoDate(v.odpcConsultedOn)) {
        if (v.odpcConsultedOn > today) issue("odpcConsultedOn", "This can't be in the future.");
        // Only a DPIA that must go to the ODPC has to be sent before it is approved. Others may be sent once signed off.
        const required = consultationRequired(filledRows(v.rows));
        if (required && v.approvedOn && isIsoDate(v.approvedOn) && v.odpcConsultedOn > v.approvedOn)
          issue("odpcConsultedOn", "This can't be after the approval date while a risk is still high.");
      }
      if (v.odpcRepliedOn && isIsoDate(v.odpcRepliedOn)) {
        if (v.odpcRepliedOn > today) issue("odpcRepliedOn", "This can't be in the future.");
        if (!v.odpcConsultedOn) issue("odpcConsultedOn", "Record when you sent the DPIA to the ODPC.");
        else if (isIsoDate(v.odpcConsultedOn) && v.odpcRepliedOn < v.odpcConsultedOn)
          issue("odpcRepliedOn", "This can't be before the DPIA was sent. If you sent it again, clear the earlier reply.");
        if (!v.odpcReply) issue("odpcReply", "Record what the ODPC said.");
      } else if (v.odpcReply && !v.odpcRepliedOn) {
        issue("odpcRepliedOn", "Record when the ODPC replied.");
      }
    })
    .transform(({ rows, ...v }) => ({
      ...v,
      reviewOn: effectiveReviewOn(v, before, reviewOnEdited),
      risks: filledRows(rows),
    }));
}

export type DpiaFormData = z.output<ReturnType<typeof dpiaFormSchema>>;

export function parseDpiaForm(
  formData: FormData,
  today: string = todayInKenya(),
  before?: Pick<DpiaLike, "approvedOn" | "reviewOn">,
) {
  const get = (k: string) => formData.get(k) ?? undefined;
  // The date input carries no edit signal of its own: a hidden field set when
  // the user changes the review date distinguishes a re-entered date from an
  // untouched default. It is echoed back on a failed submit, so it survives.
  const reviewOnEdited = get("reviewOnEdited") === "1";
  const columns = Object.fromEntries(
    Object.entries(RISK_FIELDS).map(([k, name]) => [k, formData.getAll(name).map(String)]),
  ) as Record<keyof RiskInput, string[]>;
  const rows = columns.description.map((_, i) =>
    Object.fromEntries(Object.keys(RISK_FIELDS).map((k) => [k, columns[k as keyof RiskInput][i]])),
  );
  return dpiaFormSchema(today, before, reviewOnEdited).safeParse({
    title: get("title"),
    description: get("description"),
    purposes: get("purposes"),
    necessity: get("necessity"),
    consultation: get("consultation"),
    conclusion: get("conclusion"),
    assessor: get("assessor"),
    approvedBy: get("approvedBy"),
    approvedOn: get("approvedOn"),
    reviewOn: get("reviewOn"),
    odpcConsultedOn: get("odpcConsultedOn"),
    odpcRepliedOn: get("odpcRepliedOn"),
    odpcReply: get("odpcReply"),
    rows,
  });
}
