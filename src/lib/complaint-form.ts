import { z } from "zod";
import { COMPLAINT_KIND_KEYS, defaultDueOn, dueOnAfterEdit, type ComplaintKind, type ComplaintLike } from "./complaint";
import { isIsoDate } from "./dates";

// Parses the ODPC complaint form. Kept apart from ./complaint so client
// components can use the constants without pulling zod into the bundle.

const text = (max: number) => z.string().trim().max(max).default("");

const optionalDate = z
  .string()
  .trim()
  .default("")
  .transform((v) => v || null)
  .refine((v) => v === null || isIsoDate(v), { error: "Enter a valid date." });

/**
 * `before` is the stored complaint on an edit. When given, a deadline that was
 * the law's default and is submitted unchanged follows a corrected received
 * date, so the ordering check below sees the date that will be saved. A date
 * explicitly edited is kept even when it matches the stored one.
 */
export function complaintSchema(
  today: string,
  before?: Pick<ComplaintLike, "kind" | "receivedOn" | "dueOn">,
  dueOnEdited = false,
) {
  return z
    .object({
      kind: z.enum(COMPLAINT_KIND_KEYS as [ComplaintKind, ...ComplaintKind[]], { error: "Choose what the ODPC sent." }),
      reference: text(200),
      receivedOn: optionalDate,
      dueOn: optionalDate,
      complainant: text(200),
      summary: z.string().trim().min(3, { error: "Describe what it is about." }).max(5000),
      handledBy: text(500),
      respondedOn: optionalDate,
      response: text(5000),
      reviewAppliedOn: optionalDate,
      reviewOutcome: text(5000),
      closedOn: optionalDate,
      outcome: text(5000),
    })
    .transform((v) => {
      // The deadline is the one on the notice, or the one the law gives. An
      // untouched default follows a corrected received date on an edit.
      const dueOn = v.dueOn ?? (v.receivedOn ? defaultDueOn(v.kind, v.receivedOn) : null);
      return {
        ...v,
        dueOn: before && v.receivedOn && dueOn ? dueOnAfterEdit(before, { kind: v.kind, receivedOn: v.receivedOn, dueOn }, dueOnEdited) : dueOn,
      };
    })
    .superRefine((v, ctx) => {
      const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
      if (!v.receivedOn) issue("receivedOn", "Enter the date you received it. The deadline counts from it.");
      else if (v.receivedOn > today) issue("receivedOn", "This can't be in the future.");
      if (v.dueOn) {
        if (v.receivedOn && v.dueOn < v.receivedOn) issue("dueOn", "This can't be before you received it.");
      } else if (v.receivedOn && isIsoDate(v.receivedOn) && !defaultDueOn(v.kind, v.receivedOn)) {
        issue("dueOn", "Enter the date the notice gives.");
      }
      if (v.respondedOn) {
        if (v.respondedOn > today) issue("respondedOn", "This can't be in the future.");
        else if (v.receivedOn && v.respondedOn < v.receivedOn) issue("respondedOn", "This can't be before you received it.");
      } else if (v.response && !(v.kind === "enforcement_notice" && v.reviewOutcome)) {
        // After a review there can be more to do. What was sent before stays, with no date, so the new deadline is followed.
        issue("respondedOn", "Enter the date you responded.");
      }
      if (v.kind === "enforcement_notice") {
        if (v.reviewAppliedOn) {
          if (v.reviewAppliedOn > today) issue("reviewAppliedOn", "This can't be in the future.");
          else if (v.receivedOn && v.reviewAppliedOn < v.receivedOn) issue("reviewAppliedOn", "This can't be before you received the notice.");
        } else if (v.reviewOutcome) {
          issue("reviewAppliedOn", "Enter the date you asked for the review.");
        }
      }
      if (v.closedOn) {
        if (v.closedOn > today) issue("closedOn", "This can't be in the future.");
        else if (v.receivedOn && v.closedOn < v.receivedOn) issue("closedOn", "This can't be before you received it.");
        else if (v.respondedOn && v.closedOn < v.respondedOn) issue("closedOn", "This can't be before you responded.");
        if (!v.outcome) issue("outcome", "Record how it ended.");
      } else if (v.outcome) {
        issue("closedOn", "Enter the date it was closed.");
      }
    })
    .transform((v) => {
      // The refinements above leave both dates set: the one the notice gives, or the one the law does.
      // Only an enforcement notice can be reviewed, so one corrected to another kind keeps none of it.
      const review = v.kind === "enforcement_notice" ? {} : { reviewAppliedOn: null, reviewOutcome: "" };
      return { ...v, ...review, receivedOn: v.receivedOn as string, dueOn: v.dueOn as string };
    });
}

export type ComplaintFormData = z.output<ReturnType<typeof complaintSchema>>;

export function parseComplaintForm(
  formData: FormData,
  today: string,
  before?: Pick<ComplaintLike, "kind" | "receivedOn" | "dueOn">,
) {
  const fields = [
    "kind",
    "reference",
    "receivedOn",
    "dueOn",
    "complainant",
    "summary",
    "handledBy",
    "respondedOn",
    "response",
    "reviewAppliedOn",
    "reviewOutcome",
    "closedOn",
    "outcome",
  ] as const;
  const input = Object.fromEntries(fields.map((k) => [k, formData.get(k) ?? undefined]));
  // The date input carries no edit signal of its own: a hidden field set when
  // the user changes the deadline distinguishes a re-entered date from an
  // untouched default. It is echoed back on a failed submit, so it survives.
  const dueOnEdited = formData.get("dueOnEdited") === "1";
  return complaintSchema(today, before, dueOnEdited).safeParse(input);
}
