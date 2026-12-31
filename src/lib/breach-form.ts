import { z } from "zod";
import {
  BREACH_KIND_KEYS,
  BREACH_RISK_KEYS,
  LISTED_DATA_KEYS,
  listedDataKey,
  NO_SUBJECT_NOTICE_GROUND_KEYS,
  notificationRequired,
  notifiedLate,
  NOTIFY_WHOM,
  NOTIFY_WITHIN_HOURS,
  roleOf,
  subjectNoticeRequired,
  type BreachKind,
  type BreachRisk,
  type ListedData,
  type NoSubjectNoticeGround,
} from "./breach";
import { parseKenyaDateTime } from "./dates";
import { SENSITIVE_CATEGORIES } from "./dpa";

// Parses the breach form. Kept apart from ./breach so client components can
// use the breach constants without pulling zod into the bundle.

const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.literal("false"), z.literal(""), z.null(), z.undefined()])
  .transform((v) => v === "on" || v === "true");

const text = (max: number) => z.string().trim().max(max).default("");

/** Allowance for a slightly fast client clock when rejecting future times. */
const CLOCK_SKEW_MS = 5 * 60_000;

function dateTime(now: Date, opts: { required?: string } = {}) {
  return z
    .string()
    .trim()
    .default("")
    .transform((v, ctx) => {
      if (!v) {
        if (opts.required) ctx.addIssue({ code: "custom", message: opts.required });
        return null;
      }
      const d = parseKenyaDateTime(v);
      if (!d) {
        ctx.addIssue({ code: "custom", message: "Enter a valid date and time." });
        return null;
      }
      if (d.getTime() > now.getTime() + CLOCK_SKEW_MS) {
        ctx.addIssue({ code: "custom", message: "This can't be in the future." });
        return null;
      }
      return d;
    });
}

export function breachFormSchema(now: Date) {
  return z
    .object({
      title: z.string().trim().min(3, { error: "Give the breach a short title." }).max(200),
      kind: z.enum(BREACH_KIND_KEYS as [BreachKind, ...BreachKind[]], { error: "Choose what happened." }),
      role: z.enum(["controller", "processor"], { error: "Choose controller or processor." }),
      description: z.string().trim().min(10, { error: "Describe what happened." }).max(5000),
      discoveryNotes: text(5000),
      occurredAt: dateTime(now),
      discoveredAt: dateTime(now, { required: "Enter when you became aware of the breach." }),
      dataSubjects: text(1000),
      approxSubjects: z
        .string()
        .trim()
        .default("")
        .transform((v) => (v === "" ? null : Number(v)))
        .refine((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 1e9), {
          error: "Enter a whole number, or leave blank if unknown.",
        }),
      dataCategories: text(2000),
      sensitiveCategories: z
        .array(z.enum(SENSITIVE_CATEGORIES, { error: "Choose from the listed categories." }))
        .max(SENSITIVE_CATEGORIES.length)
        .default([]),
      dataUnintelligible: checkbox,
      listedData: z
        .array(z.enum(LISTED_DATA_KEYS as [ListedData, ...ListedData[]], { error: "Choose from the listed data." }))
        .max(LISTED_DATA_KEYS.length)
        .default([]),
      listedDataNone: checkbox,
      // The listed data the confirmation was given for: see listedDataKey.
      unlikelyConfirmed: text(1000),
      recipientConfirmed: checkbox,
      risk: z.enum(BREACH_RISK_KEYS as [BreachRisk, ...BreachRisk[]], { error: "Choose a risk level." }),
      riskNotes: text(5000),
      measures: text(5000),
      subjectAdvice: text(5000),
      unauthorisedParty: text(1000),
      contactPerson: text(500),
      notifiedAt: dateTime(now),
      notificationRef: text(200),
      delayReason: text(5000),
      subjectsNotifiedAt: dateTime(now),
      subjectsNotifiedHow: text(1000),
      noSubjectNoticeGround: z
        .union([
          z.literal("").transform(() => null),
          z.enum(NO_SUBJECT_NOTICE_GROUND_KEYS as [NoSubjectNoticeGround, ...NoSubjectNoticeGround[]]),
        ], { error: "Choose from the listed reasons." })
        .default(null),
      noSubjectNoticeReason: text(5000),
      closedAt: dateTime(now),
      lessons: text(5000),
    })
    .superRefine((v, ctx) => {
      const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
      const d = v.discoveredAt;
      if (d) {
        if (v.occurredAt && v.occurredAt > d) issue("occurredAt", "The breach can't have happened after you found out about it.");
        for (const k of ["notifiedAt", "subjectsNotifiedAt", "closedAt"] as const) {
          const t = v[k];
          if (t && t < d) issue(k, "This can't be before you became aware of the breach.");
        }
        if (v.notifiedAt && notifiedLate({ role: v.role, discoveredAt: d, notifiedAt: v.notifiedAt }) && !v.delayReason) {
          issue("delayReason", `Notification was after the ${NOTIFY_WITHIN_HOURS[roleOf(v)]}-hour deadline. Explain the delay.`);
        }
      }
      if (v.risk === "unlikely" && v.role === "controller" && !v.riskNotes) {
        issue("riskNotes", "Record why you concluded harm is unlikely. The ODPC may ask to see your reasoning.");
      }
      if (v.listedDataNone && v.listedData.length > 0) {
        issue("listedData", "You ticked data from the list and “None of these”. Untick one or the other.");
      } else if (v.risk === "unlikely" && v.role === "controller") {
        if (v.listedData.length === 0 && !v.listedDataNone) {
          issue("listedData", "Check this list before you conclude harm is unlikely. Tick what was exposed, or “None of these”.");
        } else if (v.listedData.length > 0 && v.unlikelyConfirmed !== listedDataKey(v.listedData)) {
          issue(
            "risk",
            "The law takes a breach of the data you ticked to carry a real risk of harm, so you must notify the ODPC (reg. 37). Choose “Real risk of harm”, or confirm below why this breach is different.",
          );
        }
      }
      if (v.noSubjectNoticeGround && !v.noSubjectNoticeReason) {
        issue("noSubjectNoticeReason", "Explain why. Your notification to the ODPC has to give the grounds (reg. 38(2)).");
      }
      if (v.closedAt) {
        if (notificationRequired(v) && !v.notifiedAt) {
          issue("closedAt", `Record when you notified ${NOTIFY_WHOM[roleOf(v)]} before closing this breach.`);
        }
        if (subjectNoticeRequired(v) && !v.subjectsNotifiedAt) {
          issue("closedAt", "Record when you told the people affected before closing this breach.");
        }
        if (v.risk === "unassessed") issue("closedAt", "Assess the risk before closing this breach.");
      }
    })
    // Kept only while it overrides something, so it can't carry over to a later assessment.
    .transform((v) => ({
      ...v,
      unlikelyConfirmed: v.risk === "unlikely" && v.role === "controller" && v.listedData.length > 0,
    }));
}

export type BreachFormData = z.output<ReturnType<typeof breachFormSchema>>;

export function parseBreachForm(formData: FormData, now: Date) {
  const get = (k: string) => formData.get(k) ?? undefined;
  const fields = [
    "title",
    "kind",
    "role",
    "description",
    "discoveryNotes",
    "occurredAt",
    "discoveredAt",
    "dataSubjects",
    "approxSubjects",
    "dataCategories",
    "dataUnintelligible",
    "listedDataNone",
    "unlikelyConfirmed",
    "recipientConfirmed",
    "risk",
    "riskNotes",
    "measures",
    "subjectAdvice",
    "unauthorisedParty",
    "contactPerson",
    "notifiedAt",
    "notificationRef",
    "delayReason",
    "subjectsNotifiedAt",
    "subjectsNotifiedHow",
    "noSubjectNoticeGround",
    "noSubjectNoticeReason",
    "closedAt",
    "lessons",
  ] as const;
  const input: Record<string, unknown> = Object.fromEntries(fields.map((k) => [k, get(k)]));
  input.sensitiveCategories = formData.getAll("sensitiveCategories").map(String);
  input.listedData = formData.getAll("listedData").map(String);
  return breachFormSchema(now).safeParse(input);
}
