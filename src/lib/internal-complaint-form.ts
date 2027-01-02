import { z } from "zod";
import { isIsoDate } from "./dates";
import { INTERNAL_COMPLAINT_KIND_KEYS, type InternalComplaintKind } from "./internal-complaint";
import { isUuid } from "./uuid";

// Parses the internal complaint form. Kept apart from ./internal-complaint so
// client components can use the constants without pulling zod into the bundle.

const text = (max: number) => z.string().trim().max(max).default("");

const optionalDate = z
  .string()
  .trim()
  .default("")
  .transform((v) => v || null)
  .refine((v) => v === null || isIsoDate(v), { error: "Enter a valid date." });

const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.literal("false"), z.literal(""), z.null(), z.undefined()])
  .transform((v) => v === "on" || v === "true");

export function internalComplaintSchema(today: string) {
  return z
    .object({
      receivedOn: z.string({ error: "Enter the day it reached you." }).trim().refine(isIsoDate, { error: "Enter the day it reached you." }),
      kind: z.enum(INTERNAL_COMPLAINT_KIND_KEYS as [InternalComplaintKind, ...InternalComplaintKind[]], { error: "Choose what it's about." }),
      activityId: z
        .string()
        .trim()
        .default("")
        .transform((v) => v || null)
        .refine((v) => v === null || isUuid(v), { error: "Choose an activity from the list." }),
      summary: z.string({ error: "Say what the complaint is." }).trim().min(3, { error: "Say what the complaint is." }).max(5000),
      complainant: text(500),
      onBehalf: checkbox,
      authorityProof: text(1000),
      handledBy: text(200),
      replyBy: optionalDate,
      actionTaken: text(5000),
      repliedOn: optionalDate,
      toldOfOdpc: checkbox,
      notes: text(5000),
    })
    .superRefine((v, ctx) => {
      const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
      if (v.receivedOn > today) issue("receivedOn", "This can't be in the future.");
      if (v.replyBy && v.replyBy < v.receivedOn) issue("replyBy", "This can't be before the complaint reached you.");
      if (v.repliedOn && v.repliedOn > today) issue("repliedOn", "This can't be in the future. Leave it blank until you've replied.");
      else if (v.repliedOn && v.repliedOn < v.receivedOn) issue("repliedOn", "This can't be before the complaint reached you.");
    })
    // Proof that someone may act for another person means nothing once it's the person themselves.
    .transform((v) => (v.onBehalf ? v : { ...v, authorityProof: "" }));
}

export function parseInternalComplaintForm(formData: FormData, today: string) {
  const fields = [
    "receivedOn",
    "kind",
    "activityId",
    "summary",
    "complainant",
    "onBehalf",
    "authorityProof",
    "handledBy",
    "replyBy",
    "actionTaken",
    "repliedOn",
    "toldOfOdpc",
    "notes",
  ] as const;
  const input = Object.fromEntries(fields.map((k) => [k, formData.get(k) ?? undefined]));
  return internalComplaintSchema(today).safeParse(input);
}
