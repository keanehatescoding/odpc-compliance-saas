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
 * date, so the ordering check below sees the date that will be saved.
 */
export function complaintSchema(today: string, before?: Pick<ComplaintLike, "kind" | "receivedOn" | "dueOn">) {
  // The deadline to validate/save: the one on the notice, or the law's default.
  // On an edit, an untouched default follows a corrected received date.
  const effectiveDueOn = (v: { kind: ComplaintKind; receivedOn: string | null; dueOn: string | null }) => {
    const receivedOn = v.receivedOn && isIsoDate(v.receivedOn) ? v.receivedOn : null;
    // Keep an invalid dueOn as-is so its field-level error is the one reported;
    // only compute the law's default when it was left blank.
    const dueOn = v.dueOn ?? (receivedOn ? defaultDueOn(v.kind, receivedOn) : null);
    if (!dueOn || !isIsoDate(dueOn)) return dueOn;
    return before && receivedOn
      ? dueOnAfterEdit(before, { kind: v.kind, receivedOn, dueOn })
      : dueOn;
  };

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
      closedOn: optionalDate,
      outcome: text(5000),
    })
    .superRefine((v, ctx) => {
      const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
      if (!v.receivedOn) issue("receivedOn", "Enter the date you received it. The deadline counts from it.");
      else if (v.receivedOn > today) issue("receivedOn", "This can't be in the future.");
      const dueOn = effectiveDueOn(v);
      if (dueOn) {
        if (v.receivedOn && isIsoDate(v.receivedOn) && dueOn < v.receivedOn) issue("dueOn", "This can't be before you received it.");
      } else if (v.receivedOn && isIsoDate(v.receivedOn) && !defaultDueOn(v.kind, v.receivedOn)) {
        issue("dueOn", "Enter the date the notice gives.");
      }
      if (v.respondedOn) {
        if (v.respondedOn > today) issue("respondedOn", "This can't be in the future.");
        else if (v.receivedOn && v.respondedOn < v.receivedOn) issue("respondedOn", "This can't be before you received it.");
      } else if (v.response) {
        issue("respondedOn", "Enter the date you responded.");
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
      const dueOn = effectiveDueOn(v) as string;
      return { ...v, receivedOn: v.receivedOn as string, dueOn };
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
    "closedOn",
    "outcome",
  ] as const;
  const input = Object.fromEntries(fields.map((k) => [k, formData.get(k) ?? undefined]));
  return complaintSchema(today, before).safeParse(input);
}
