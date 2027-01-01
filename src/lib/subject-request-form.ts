import { z } from "zod";
import { isIsoDate } from "./dates";
import {
  isRestriction,
  kindInfo,
  liftRecord,
  REQUEST_KIND_KEYS,
  REQUEST_OUTCOME_KEYS,
  THIRD_PARTY_ANSWER_KEYS,
  thirdPartyRecord,
  type RequestKind,
  type RequestOutcome,
  type RestrictionLike,
  type ThirdPartyAnswer,
  type ThirdPartyRecord,
} from "./subject-request";

// Parses the data subject request form. Kept apart from ./subject-request so
// client components can use the constants without pulling zod into the bundle.

const text = (max: number) => z.string().trim().max(max).default("");

const optionalDate = z
  .string()
  .trim()
  .default("")
  .transform((v) => v || null)
  .refine((v) => v === null || isIsoDate(v), { error: "Enter a valid date." });

export function subjectRequestSchema(today: string) {
  return z
    .object({
      kind: z.enum(REQUEST_KIND_KEYS as [RequestKind, ...RequestKind[]], { error: "Choose what they asked for." }),
      receivedOn: optionalDate,
      requesterName: z.string().trim().min(1, { error: "Enter who made the request." }).max(200),
      requesterContact: text(500),
      representative: text(500),
      representativeAuthority: text(1000),
      channel: text(200),
      details: z.string().trim().min(3, { error: "Describe what they asked for." }).max(5000),
      identityCheck: text(1000),
      outcome: z
        .union([z.enum(REQUEST_OUTCOME_KEYS as [RequestOutcome, ...RequestOutcome[]]), z.literal("")], {
          error: "Choose an outcome.",
        })
        .default("")
        .transform((v) => v || null),
      respondedOn: optionalDate,
      response: text(5000),
      reviewedBy: text(200),
      reviewConsidered: text(5000),
      thirdParties: z
        .union([z.enum(THIRD_PARTY_ANSWER_KEYS as [ThirdPartyAnswer, ...ThirdPartyAnswer[]]), z.literal("")], {
          error: "Choose an answer.",
        })
        .default("")
        .transform((v) => v || null),
      thirdPartiesToldOn: optionalDate,
      thirdPartiesNotes: text(5000),
      liftToldOn: optionalDate,
      liftedOn: optionalDate,
      liftNotes: text(5000),
    })
    .superRefine((v, ctx) => {
      const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
      if (!v.receivedOn) issue("receivedOn", "Enter the date you received the request. The deadline counts from it.");
      else if (v.receivedOn > today) issue("receivedOn", "This can't be in the future.");
      if (v.respondedOn) {
        if (v.respondedOn > today) issue("respondedOn", "This can't be in the future.");
        else if (v.receivedOn && v.respondedOn < v.receivedOn) issue("respondedOn", "This can't be before you received the request.");
        if (!v.outcome) issue("outcome", "Choose the outcome of your response.");
      } else if (v.outcome) {
        issue("respondedOn", "Enter the date you responded.");
      }
      if (v.representativeAuthority && !v.representative) issue("representative", "Enter who is acting for them, or clear what shows they may.");
      if (v.kind === "automated" && v.outcome === "completed") {
        if (!v.reviewedBy) issue("reviewedBy", "Enter who reconsidered the decision. It has to be a person.");
        if (!v.reviewConsidered) issue("reviewConsidered", "Say what they took into account.");
        if (!v.response) issue("response", "Say what you did and the outcome. You must tell the person both in writing.");
      }
      if (v.outcome === "declined" && !v.response) {
        issue("response", "Record your reasons for declining. You must give them to the person in writing.");
      }
      if (v.outcome === "restricted") {
        if (!kindInfo(v.kind).restrictInstead) issue("outcome", "Only a correction or erasure can be answered by restricting the data instead.");
        else if (!v.response) issue("response", "Say what the data is needed as evidence for.");
      }
      if (isRestriction(v)) {
        for (const path of ["liftToldOn", "liftedOn"] as const) {
          const on = v[path];
          if (on && on > today) issue(path, "This can't be in the future.");
          else if (on && v.receivedOn && on < v.receivedOn) issue(path, "This can't be before you received the request.");
        }
      }
      // The answer is dropped for any other kind of request, so there's nothing to check.
      if (!kindInfo(v.kind).tellThirdParties) return;
      if (v.thirdPartiesToldOn) {
        if (v.thirdPartiesToldOn > today) issue("thirdPartiesToldOn", "This can't be in the future.");
        else if (v.receivedOn && v.thirdPartiesToldOn < v.receivedOn) issue("thirdPartiesToldOn", "This can't be before you received the request.");
        if (!v.thirdParties) issue("thirdParties", "Choose whether you've told them all.");
        else if (v.thirdParties === "not_shared") issue("thirdPartiesToldOn", "Clear this date if the data wasn't shared with anyone.");
      } else if (v.thirdParties === "told") {
        issue("thirdPartiesToldOn", "Enter the date you told them.");
      }
      if (v.thirdParties === "told" && !v.thirdPartiesNotes) issue("thirdPartiesNotes", "Say who you told.");
      if (v.thirdParties === "not_told" && !v.thirdPartiesNotes) {
        issue("thirdPartiesNotes", "Say who you couldn't tell, why, and what you tried.");
      }
    });
}

export type SubjectRequestFormData = z.output<ReturnType<typeof subjectRequestSchema>>;

/**
 * Parses the form. For an edit, `before` is the saved request: it decides which
 * answers about third parties and lifting a restriction still stand, so one
 * that's being cleared isn't checked. What it says about reconsidering an
 * automated decision stays when the form didn't ask.
 */
export function parseSubjectRequestForm(formData: FormData, today: string, before?: ThirdPartyRecord & RestrictionLike & { liftNotes: string; reviewedBy: string; reviewConsidered: string }) {
  const fields = [
    "kind",
    "receivedOn",
    "requesterName",
    "requesterContact",
    "representative",
    "representativeAuthority",
    "channel",
    "details",
    "identityCheck",
    "outcome",
    "respondedOn",
    "response",
    "reviewedBy",
    "reviewConsidered",
    "thirdParties",
    "thirdPartiesToldOn",
    "thirdPartiesNotes",
    "liftToldOn",
    "liftedOn",
    "liftNotes",
  ] as const;
  const input = Object.fromEntries(fields.map((k) => [k, formData.get(k) ?? undefined]));
  if (before) {
    input.reviewedBy ??= before.reviewedBy;
    input.reviewConsidered ??= before.reviewConsidered;
    const text = (key: string) => String(formData.get(key) ?? "").trim();
    const submitted = formData.has("thirdParties")
      ? { thirdParties: text("thirdParties") || null, thirdPartiesToldOn: text("thirdPartiesToldOn") || null, thirdPartiesNotes: text("thirdPartiesNotes") }
      : null;
    const now = { kind: text("kind"), outcome: text("outcome") || null };
    const kept = thirdPartyRecord(before, now, submitted);
    Object.assign(input, { ...kept, thirdParties: kept.thirdParties ?? "", thirdPartiesToldOn: kept.thirdPartiesToldOn ?? "" });
    const lift = liftRecord(
      before,
      now,
      formData.has("liftedOn") ? { liftToldOn: text("liftToldOn") || null, liftedOn: text("liftedOn") || null, liftNotes: text("liftNotes") } : null,
    );
    Object.assign(input, { ...lift, liftToldOn: lift.liftToldOn ?? "", liftedOn: lift.liftedOn ?? "" });
  }
  return subjectRequestSchema(today).safeParse(input);
}
