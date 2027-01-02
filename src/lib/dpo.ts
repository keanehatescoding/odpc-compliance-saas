import { formatDate } from "./dates";
import { SECTORS, type Sector } from "./dpa";

// The data protection officer. Section 24(1) of the Data Protection Act, 2019
// says a controller or processor "may designate or appoint" one, in particular
// where it is a public or private body, its core activities need regular and
// systematic monitoring of data subjects, or they consist of processing
// sensitive personal data. Section 24(6): a controller or processor "shall
// publish the contact details of the data protection officer on the website and
// communicate them to the Data Commissioner". Section 24(7) lists the DPO's
// duties. Plain-language summary; check against the Act and current ODPC
// guidance before relying on it.

export const DPO_PROVISION = "Data Protection Act, 2019, s.24";

/** How the officer is engaged, as the ODPC's contact form (annexure 1 of its 2026 guidance note) lists it. */
export const DPO_TYPES = {
  internal: "On your staff",
  external: "From outside, such as a consultant or a firm",
  shared: "Shared with related organisations",
} as const;

export type DpoType = keyof typeof DPO_TYPES;
export const DPO_TYPE_KEYS = Object.keys(DPO_TYPES) as DpoType[];

/** The form's own words for each. */
export const DPO_TYPE_FORM: Record<DpoType, string> = { internal: "Internal", external: "External", shared: "Shared" };

export interface DpoLike {
  dpoDesignated: boolean | null;
  dpoName: string | null;
  dpoEmail: string | null;
  dpoPhone: string | null;
  dpoJobTitle: string | null;
  dpoType: string | null;
  dpoAppointedOn: string | null;
  dpoNotifiedOn: string | null;
  dpoDetailsChangedOn: string | null;
}

/** The details s.24(6) says are published and sent to the Data Commissioner. */
export const DPO_DETAILS = ["dpoName", "dpoEmail", "dpoPhone"] as const;

const norm = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());

/**
 * Whether an edit changed the DPO's details, or designated one. The job title
 * and type count only once they had an answer: filling them in for an officer
 * the Data Commissioner already knows about isn't a change to report.
 */
export function dpoDetailsChanged(before: Partial<DpoLike>, after: Partial<DpoLike>): boolean {
  if (after.dpoDesignated && !before.dpoDesignated) return true;
  return (
    DPO_DETAILS.some((k) => k in after && norm(before[k]) !== norm(after[k])) ||
    (["dpoJobTitle", "dpoType"] as const).some((k) => k in after && norm(before[k]) !== "" && norm(before[k]) !== norm(after[k]))
  );
}

/**
 * The dpoDetailsChangedOn to store after an edit. Changed details are dated
 * today, unless the same edit records a new date they were sent to the Data
 * Commissioner, which says the details as saved are the ones sent (such as an
 * organisation entering a DPO it reported before it used Kinga). Clearing the
 * sent date doesn't count: nothing was sent, so the change is dated today.
 */
export function nextDpoDetailsChangedOn(before: DpoLike, after: Partial<DpoLike>, today: string): string | null {
  if (!dpoDetailsChanged(before, after)) return before.dpoDetailsChangedOn;
  const sentOn = "dpoNotifiedOn" in after ? norm(after.dpoNotifiedOn) : "";
  if (sentOn && sentOn !== norm(before.dpoNotifiedOn)) {
    // An earlier change date stands; a later one would say these details came after they were sent.
    return before.dpoDetailsChangedOn && before.dpoDetailsChangedOn <= sentOn ? before.dpoDetailsChangedOn : null;
  }
  return today;
}

export type DpoIssue =
  | { kind: "unanswered" }
  | { kind: "no_name" }
  | { kind: "no_contact" }
  | { kind: "not_notified" }
  | { kind: "changed_since_notified"; changedOn: string; notifiedOn: string };

/** What the record still needs. None once a DPO is recorded and sent, or the organisation has said it has none. */
export function dpoIssues(o: DpoLike): DpoIssue[] {
  if (o.dpoDesignated === null) return [{ kind: "unanswered" }];
  if (!o.dpoDesignated) return [];
  const issues: DpoIssue[] = [];
  if (!o.dpoName?.trim()) issues.push({ kind: "no_name" });
  if (!o.dpoEmail?.trim() && !o.dpoPhone?.trim()) issues.push({ kind: "no_contact" });
  if (!o.dpoNotifiedOn) issues.push({ kind: "not_notified" });
  else if (o.dpoDetailsChangedOn && o.dpoDetailsChangedOn > o.dpoNotifiedOn) {
    issues.push({ kind: "changed_since_notified", changedOn: o.dpoDetailsChangedOn, notifiedOn: o.dpoNotifiedOn });
  }
  return issues;
}

/** What to do about an issue, as a next step. */
export function dpoTodo(issue: DpoIssue): string {
  switch (issue.kind) {
    case "unanswered":
      return "Say whether you have a data protection officer";
    case "no_name":
      return "Name your data protection officer";
    case "no_contact":
      return "Add an email address or phone number for your data protection officer";
    case "not_notified":
      return "Send your data protection officer's contact details to the Data Commissioner, and record the date";
    case "changed_since_notified":
      return `Send the data protection officer's new details to the Data Commissioner (changed ${formatDate(issue.changedOn)})`;
  }
}

/** The same issue as the compliance report states it. */
export function dpoFinding(issue: DpoIssue): string {
  switch (issue.kind) {
    case "unanswered":
      return "Whether the organisation has designated a data protection officer isn't recorded.";
    case "no_name":
      return "A data protection officer is designated, but who it is isn't recorded.";
    case "no_contact":
      return "No email address or phone number is recorded for the data protection officer, so there are no contact details to publish.";
    case "not_notified":
      return "The data protection officer's contact details aren't recorded as sent to the Data Commissioner.";
    case "changed_since_notified":
      return `The data protection officer's details changed on ${formatDate(issue.changedOn)}, after they were last sent to the Data Commissioner on ${formatDate(issue.notifiedOn)}.`;
  }
}

/** The DPO's contact as the privacy notice prints it, or null when there's none to print. */
export function publishedDpo(o: DpoLike): { label: string; value: string }[] | null {
  if (!o.dpoDesignated) return null;
  const items = [
    o.dpoName?.trim() && { label: "Name", value: o.dpoName.trim() },
    o.dpoEmail?.trim() && { label: "Email", value: o.dpoEmail.trim() },
    o.dpoPhone?.trim() && { label: "Phone", value: o.dpoPhone.trim() },
  ].filter((i): i is { label: string; value: string } => Boolean(i));
  return o.dpoEmail?.trim() || o.dpoPhone?.trim() ? items : null;
}

/** What s.24 asks of the person chosen, as a checklist beside the form. */
export const DPO_CHECKLIST = [
  "They have relevant academic or professional qualifications, including knowledge of data protection (s.24(5)).",
  "Their other duties, if they are on staff, don't conflict with the role (s.24(2)).",
  "Every entity they act for can reach them, if a group shares one (s.24(3)).",
  "Their contact details are on your website and in your privacy notice, and have been sent to the Data Commissioner (s.24(6)).",
  "They advise you and your staff, oversee compliance, train staff, advise on impact assessments and work with the Data Commissioner (s.24(7)).",
] as const;

// Jobs the ODPC's 2026 guidance note gives as examples of a conflict (head of
// IT, HR director, legal counsel, compliance manager), and the people who run
// the organisation, who decide how it uses data.
const CONFLICTING_JOBS = [
  /\b(head|director|manager|chief)\b.*\b(it|ict|information|technology|systems|hr|human resources?|legal|compliance|marketing|operations)\b/i,
  /\b(it|ict|information|technology|systems|hr|human resources?|legal|compliance|marketing|operations)\b.*\b(head|director|manager)\b/i,
  /\b(legal|general) counsel\b/i,
  /\b(ceo|cio|cto|coo|chief executive|(managing|executive) director|general manager|proprietor|owner)\b/i,
  /\bhead[ -]?(teacher|master|mistress)\b/i,
  // Only as the whole title: a principal records officer runs nothing.
  /^\s*((school|college|deputy) )?principal\s*$/i,
];

/** Whether the officer's job may conflict with the role (s.24(2)). An outside officer's title is from another employer, so it isn't checked. */
export function dpoConflict(o: Pick<DpoLike, "dpoDesignated" | "dpoJobTitle" | "dpoType">): boolean {
  if (!o.dpoDesignated || o.dpoType === "external" || !o.dpoJobTitle) return false;
  return CONFLICTING_JOBS.some((re) => re.test(o.dpoJobTitle!));
}

/** Where the form goes, from the same guidance note. */
export const DPO_FORM_ADDRESS = ["The Office of the Data Protection Commissioner", "Britam Towers, 12th Floor", "P.O. Box 30920 – 00100", "Nairobi"] as const;
export const DPO_FORM_EMAIL = "registration@odpc.go.ke";

export interface DpoFormRow {
  label: string;
  /** Empty when Kinga doesn't hold the answer. */
  value: string;
}

/** The ODPC's DPO Contact Submission Form, in its order and words, filled in from what's recorded. */
export function dpoFormRows(
  o: DpoLike & { name: string; sector: string; kind: string },
  registrations: { role: string; certificateNumber: string | null }[],
): DpoFormRow[] {
  const numbered = registrations.filter((r) => r.certificateNumber?.trim());
  const text = (v: string | null) => v?.trim() ?? "";
  return [
    { label: "Organisation Name", value: text(o.name) },
    {
      label: "ODPC Registration Number",
      value: numbered.map((r) => `${r.certificateNumber!.trim()}${numbered.length > 1 ? ` (${r.role})` : ""}`).join(", "),
    },
    { label: "Sector", value: SECTORS[o.sector as Sector] ?? o.sector },
    { label: "Type of Entity", value: o.kind === "public" ? "Public Entity" : "Private Entity" },
    { label: "DPO Full Name", value: text(o.dpoName) },
    { label: "DPO Job Title", value: text(o.dpoJobTitle) },
    { label: "DPO Type", value: o.dpoType ? DPO_TYPE_FORM[o.dpoType as DpoType] : "" },
    { label: "Date of Appointment/Designation", value: o.dpoAppointedOn ? formatDate(o.dpoAppointedOn) : "" },
    { label: "Official Email Address", value: text(o.dpoEmail) },
    { label: "Telephone Number", value: text(o.dpoPhone) },
  ];
}
