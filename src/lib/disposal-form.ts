import { z } from "zod";
import { isIsoDate } from "./dates";
import { NOTHING_DUE, STORED_METHODS, STORED_REASONS } from "./disposal";
import { isUuid } from "./uuid";

// Parses the disposal form. Kept apart from ./disposal so client components
// can use the constants without pulling zod into the bundle.

const text = (max: number) => z.string().trim().max(max).default("");

const optionalDate = z
  .string()
  .trim()
  .default("")
  .transform((v) => v || null)
  .refine((v) => v === null || isIsoDate(v), { error: "Enter a valid date." });

const optionalCount = z
  .string()
  .trim()
  .default("")
  .refine((v) => v === "" || (/^\d{1,9}$/.test(v) && Number(v) > 0), { error: "Enter a whole number, or leave it blank." })
  .transform((v) => (v === "" ? null : Number(v)));

const optionalId = z
  .string()
  .trim()
  .default("")
  .transform((v) => v || null)
  .refine((v) => v === null || isUuid(v), { error: "Choose an activity from the list." });

export function disposalSchema(today: string, check = false) {
  return z
    .object({
      description: z.string().trim().min(3, { error: check ? "Say what was checked." : "Say what was disposed of." }).max(500),
      activityId: optionalId,
      disposedOn: z
        .string({ error: "Enter the date it was done." })
        .trim()
        .refine(isIsoDate, { error: "Enter the date it was done." }),
      method: z.enum(STORED_METHODS, { error: "Choose how it was disposed of." }),
      reason: z.enum(STORED_REASONS, { error: "Choose why it was disposed of." }),
      recordCount: optionalCount,
      authorisedBy: text(200),
      carriedOutBy: text(200),
      evidence: text(1000),
      nextOn: optionalDate,
      notes: text(5000),
    })
    .superRefine((v, ctx) => {
      const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
      // Only a check has neither a method nor a reason, and it says so in the "found" field.
      if (!check && v.method === NOTHING_DUE) issue("method", "Choose how it was disposed of.");
      if (!check && v.reason === NOTHING_DUE) issue("reason", "Choose why it was disposed of.");
      if (!isIsoDate(v.disposedOn)) return;
      if (v.disposedOn > today) issue("disposedOn", `This can't be in the future. Record the ${check ? "check" : "disposal"} once it has been done.`);
      if (v.nextOn && v.nextOn <= v.disposedOn) issue("nextOn", `This must be after the ${check ? "check" : "disposal"}.`);
    });
}

export type DisposalFormData = z.output<ReturnType<typeof disposalSchema>>;

export function parseDisposalForm(formData: FormData, today: string) {
  const fields = [
    "description",
    "activityId",
    "disposedOn",
    "method",
    "reason",
    "recordCount",
    "authorisedBy",
    "carriedOutBy",
    "evidence",
    "nextOn",
    "notes",
  ] as const;
  const input = Object.fromEntries(fields.map((k) => [k, formData.get(k) ?? undefined]));
  const check = formData.get("found") === NOTHING_DUE;
  // A check has nothing to count and no method or reason, whatever the form held before it was marked as one.
  return disposalSchema(today, check).safeParse(check ? { ...input, method: NOTHING_DUE, reason: NOTHING_DUE, recordCount: "" } : input);
}
