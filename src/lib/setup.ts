import { z } from "zod";
import { registrationSchema } from "./registration-form";

export const draftSchema = z.object({
  step: z.int().min(0).max(3),
  status: z.enum(["", "issued", "pending", "none", "unsure"]),
  role: z.enum(["", "controller", "processor"]),
  certificateNumber: z.string().max(100),
  issuedOn: z.string().max(10),
  expiresOn: z.string().max(10),
  appliedOn: z.string().max(10),
  selected: z.array(z.string().max(64)).max(50),
  other: z.boolean(),
});

export type Draft = z.infer<typeof draftSchema>;
export const blank: Draft = {
  step: 0, status: "", role: "", certificateNumber: "", appliedOn: "",
  issuedOn: "", expiresOn: "", selected: [], other: false,
};

export function setupRegistration(d: Draft, today: string) {
  if (!d.status) return { error: "Choose your registration status." };
  if (d.status === "none" || d.status === "unsure") return { data: null };
  if (!d.role) return { error: "Select the role shown on your application or certificate." };
  const issued = d.status === "issued";
  if (issued && (!d.issuedOn || !d.expiresOn)) return { error: "Enter both dates from your certificate." };
  if (!issued && !d.appliedOn) return { error: "Enter the date you applied." };
  const result = registrationSchema(today).safeParse({
    role: d.role, certificateNumber: issued ? d.certificateNumber : "",
    appliedOn: issued ? "" : d.appliedOn, issuedOn: issued ? d.issuedOn : "", expiresOn: issued ? d.expiresOn : "",
  });
  return result.success ? { data: result.data } : { error: result.error.issues[0].message };
}
