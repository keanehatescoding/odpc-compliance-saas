import { z } from "zod";
import { isIsoDate, todayInKenya } from "./dates";
import { defaultExpiry, expiresOnAfterEdit, type RegistrationLike } from "./registration";

// Parses the registration (ODPC certificate) form. Kept apart from ./registration
// so client components can use it without pulling zod into the bundle.

const text = (max: number) => z.string().trim().max(max).default("");

const optionalDate = z
  .string()
  .trim()
  .default("")
  .transform((v) => v || null)
  .refine((v) => v === null || isIsoDate(v), { error: "Enter a valid date." });

const pastDate = z
  .string()
  .trim()
  .default("")
  .transform((v) => v || null)
  .refine((v) => v === null || isIsoDate(v), { error: "Enter a valid date." });

/**
 * `before` is the stored registration on an edit. When given, an expiry that
 * was the 24-month default and is submitted unchanged follows a corrected
 * issue date, so the ordering check below sees the date that will be saved.
 */
export function registrationSchema(today: string, before?: Pick<RegistrationLike, "issuedOn" | "expiresOn">) {
  return z
    .object({
      role: z.enum(["controller", "processor"], { error: "Choose controller or processor." }),
      certificateNumber: z
        .string()
        .trim()
        .max(100)
        .transform((v) => v || null),
      appliedOn: pastDate,
      issuedOn: pastDate,
      expiresOn: optionalDate,
      notes: text(2000),
    })
    .transform((v) => {
      const expiresOn = v.expiresOn ?? (v.issuedOn ? defaultExpiry(v.issuedOn) : null);
      return {
        ...v,
        expiresOn: before ? expiresOnAfterEdit(before, { issuedOn: v.issuedOn, expiresOn }) : expiresOn,
      };
    })
    .superRefine((v, ctx) => {
      const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
      if (v.appliedOn && isIsoDate(v.appliedOn) && v.appliedOn > today) issue("appliedOn", "This can't be in the future.");
      if (v.issuedOn && isIsoDate(v.issuedOn) && v.issuedOn > today) issue("issuedOn", "This can't be in the future.");
      if (v.issuedOn && v.expiresOn && v.expiresOn <= v.issuedOn) {
        ctx.addIssue({ code: "custom", path: ["expiresOn"], message: "Expiry must be after the issue date." });
      }
      if (v.expiresOn && !v.issuedOn) {
        ctx.addIssue({ code: "custom", path: ["issuedOn"], message: "Enter the issue date shown on the certificate." });
      }
    });
}

// Alias for callers that prefer the form-style name.
export const registrationFormSchema = registrationSchema;

export type RegistrationFormData = z.output<ReturnType<typeof registrationSchema>>;

export function parseRegistrationForm(
  formData: FormData,
  today: string = todayInKenya(),
  before?: Pick<RegistrationLike, "issuedOn" | "expiresOn">,
) {
  return registrationSchema(today, before).safeParse({
    role: formData.get("role"),
    certificateNumber: formData.get("certificateNumber") ?? "",
    appliedOn: formData.get("appliedOn") ?? "",
    issuedOn: formData.get("issuedOn") ?? "",
    expiresOn: formData.get("expiresOn") ?? "",
    notes: formData.get("notes") ?? "",
  });
}

// Alias for callers that prefer the plural form-style name.
export const parseRegistrationsForm = parseRegistrationForm;
