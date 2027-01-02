import { z } from "zod";
import { isIsoDate } from "./dates";
import { SHARING_DIRECTION_KEYS, SHARING_FREQUENCY_KEYS, type SharingDirection, type SharingFrequency } from "./sharing";
import { isUuid } from "./uuid";

// Parses the data sharing form. Kept apart from ./sharing so client components
// can use the constants without pulling zod into the bundle.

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

export function sharingSchema(today: string) {
  return z
    .object({
      activityId: z
        .string({ error: "Choose the processing activity this data belongs to." })
        .trim()
        .refine(isUuid, { error: "Choose the processing activity this data belongs to." }),
      recipient: z.string().trim().min(2, { error: "Say who you share with." }).max(200),
      direction: z.enum(SHARING_DIRECTION_KEYS as [SharingDirection, ...SharingDirection[]], { error: "Choose which way the data goes." }),
      frequency: z.enum(SHARING_FREQUENCY_KEYS as [SharingFrequency, ...SharingFrequency[]], { error: "Choose whether the sharing is routine or a one-off." }),
      outsideKenya: checkbox,
      dataShared: text(2000),
      purpose: text(2000),
      retention: text(1000),
      safeguards: text(5000),
      legalDuty: text(500),
      requestedOn: optionalDate,
      requestRef: text(500),
      agreementSignedOn: optionalDate,
      agreementRef: text(500),
      startedOn: optionalDate,
      reviewOn: optionalDate,
      notes: text(5000),
    })
    .superRefine((v, ctx) => {
      const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
      if (v.requestedOn && v.requestedOn > today) issue("requestedOn", "This can't be in the future.");
      if (v.agreementSignedOn && v.agreementSignedOn > today) issue("agreementSignedOn", "This can't be in the future. Leave it blank until it's signed.");
      if (v.reviewOn && v.agreementSignedOn && v.reviewOn < v.agreementSignedOn) issue("reviewOn", "This can't be before the agreement was signed.");
      if (v.reviewOn && v.startedOn && v.reviewOn < v.startedOn) issue("reviewOn", "This can't be before the sharing started.");
    });
}

export function parseSharingForm(formData: FormData, today: string) {
  const fields = [
    "activityId",
    "recipient",
    "direction",
    "frequency",
    "outsideKenya",
    "dataShared",
    "purpose",
    "retention",
    "safeguards",
    "legalDuty",
    "requestedOn",
    "requestRef",
    "agreementSignedOn",
    "agreementRef",
    "startedOn",
    "reviewOn",
    "notes",
  ] as const;
  const input = Object.fromEntries(fields.map((k) => [k, formData.get(k) ?? undefined]));
  return sharingSchema(today).safeParse(input);
}
