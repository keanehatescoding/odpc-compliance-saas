import { formatDateTime } from "./dates";
import type { RegistrationRole } from "./dpa";

// Personal data breaches under s.43 of the Data Protection Act, 2019. A
// controller notifies the Data Commissioner within 72 hours of becoming aware
// of a breach that carries a real risk of harm, and tells affected people. A
// processor tells its controller within 48 hours. Plain-language summary;
// check against current ODPC guidance before relying on it.

export const BREACH_KINDS = {
  unauthorised_access: "Unauthorised access (hacking, stolen login)",
  misdirected: "Sent to the wrong person (email, SMS, WhatsApp)",
  loss_theft: "Lost or stolen device or paper records",
  ransomware: "Ransomware or other malware",
  insider: "Staff misuse or snooping",
  disclosure: "Published or disclosed by mistake",
  destruction: "Accidental deletion, alteration or destruction",
  other: "Other",
} as const;

export type BreachKind = keyof typeof BREACH_KINDS;
export const BREACH_KIND_KEYS = Object.keys(BREACH_KINDS) as BreachKind[];

export const BREACH_RISKS = {
  unassessed: "Not yet assessed",
  unlikely: "Unlikely to result in harm",
  real_risk: "Real risk of harm to data subjects",
} as const;

export type BreachRisk = keyof typeof BREACH_RISKS;
export const BREACH_RISK_KEYS = Object.keys(BREACH_RISKS) as BreachRisk[];

/**
 * Data whose exposure is taken to carry a real risk of harm (reg. 37 and the
 * Second Schedule to the General Regulations), grouped into plain-language
 * lines. All but the last also need the person's full name or identification
 * number to have been exposed (reg. 37(1)(a)); a login doesn't (reg. 37(1)(b)).
 */
export const LISTED_DATA = {
  income: "Pay or other income: wages, fees, commission, allowances, sales of goods or property",
  account_card: "Bank or finance company account numbers, or card numbers",
  transactions: "Money deposited, withdrawn, paid to them or property transferred to them",
  debts_credit: "Debts and balances owed by or to them, loans, net worth or creditworthiness",
  investments_insurance: "Investments in capital markets, or health, accident or life insurance policies",
  health_treatment:
    "Diagnosis or treatment of a sexually transmitted disease, HIV, a mental disorder or addiction; contraception, abortion, or egg, sperm or organ donation",
  abuse_suicide: "Domestic, child or sexual abuse, or suicide or attempted suicide",
  child_protection: "Who a child in conflict with the law, or in need of care and protection, is",
  adoption: "Adoption, or who someone's natural or adoptive parents are",
  private_key: "A private key for electronic signatures or records",
  login: "An account name or number together with its password, PIN, security answer or other way in",
} as const;

export type ListedData = keyof typeof LISTED_DATA;
export const LISTED_DATA_KEYS = Object.keys(LISTED_DATA) as ListedData[];

/**
 * Why affected people won't be told, or not yet, when the data was readable.
 * Data nobody could read is recorded on its own (s.43(6)).
 */
export const NO_SUBJECT_NOTICE_GROUNDS = {
  identity_unknown: "We can't establish who the affected people are (s.43(1)(b))",
  investigation: "Telling them is delayed or limited while an offence is prevented or investigated (s.43(4))",
} as const;

export type NoSubjectNoticeGround = keyof typeof NO_SUBJECT_NOTICE_GROUNDS;
export const NO_SUBJECT_NOTICE_GROUND_KEYS = Object.keys(NO_SUBJECT_NOTICE_GROUNDS) as NoSubjectNoticeGround[];

/** Hours from discovery to the notification deadline, by the organisation's role. */
export const NOTIFY_WITHIN_HOURS: Record<RegistrationRole, number> = { controller: 72, processor: 48 };

/** Who must be notified, by role. */
export const NOTIFY_WHOM: Record<RegistrationRole, string> = {
  controller: "the ODPC",
  processor: "the data controller",
};

const HOUR = 3_600_000;

export interface BreachLike {
  role: RegistrationRole | string;
  discoveredAt: Date;
  risk: BreachRisk | string;
  dataUnintelligible: boolean;
  /** Keys of LISTED_DATA the breach exposed. */
  listedData: string[];
  /** Someone checked the list and none of it was exposed. */
  listedDataNone: boolean;
  noSubjectNoticeGround: string | null;
  notifiedAt: Date | null;
  subjectsNotifiedAt: Date | null;
  closedAt: Date | null;
}

export function roleOf(b: Pick<BreachLike, "role">): RegistrationRole {
  return b.role === "processor" ? "processor" : "controller";
}

export function notificationDeadline(b: Pick<BreachLike, "role" | "discoveredAt">): Date {
  return new Date(b.discoveredAt.getTime() + NOTIFY_WITHIN_HOURS[roleOf(b)] * HOUR);
}

/**
 * Whether the breach must be notified. A processor always tells its
 * controller. A controller must notify unless it has assessed the risk as
 * unlikely; until it has assessed the risk, the clock is treated as running.
 */
export function notificationRequired(b: Pick<BreachLike, "role" | "risk">): boolean {
  return roleOf(b) === "processor" || b.risk !== "unlikely";
}

/**
 * Whether affected people should be told directly. Not required when the data
 * was unintelligible to whoever got it (e.g. strong encryption), or when who
 * they are can't be established. An investigation only delays it.
 */
export function subjectNoticeRequired(
  b: Pick<BreachLike, "role" | "risk" | "dataUnintelligible" | "noSubjectNoticeGround">,
): boolean {
  return (
    roleOf(b) === "controller" &&
    b.risk === "real_risk" &&
    !b.dataUnintelligible &&
    b.noSubjectNoticeGround !== "identity_unknown"
  );
}

/**
 * A breach a controller has ruled out as unlikely to cause harm without saying
 * whether it exposed listed data, as all were before the question existed. The
 * assessment stands until someone answers, so this doesn't restart the clock.
 */
export function listedDataUnchecked(
  b: Pick<BreachLike, "role" | "risk" | "listedData" | "listedDataNone" | "notifiedAt" | "closedAt">,
): boolean {
  return !b.closedAt && !b.notifiedAt && !notificationRequired(b) && b.listedData.length === 0 && !b.listedDataNone;
}

/** The task that goes with `listedDataUnchecked`. */
export const CHECK_LISTED_DATA = "Check whether the breach exposed data the law treats as a real risk of harm";

/** The labels of the listed data a breach exposed, in the order of the list. */
export function listedDataLabels(keys: string[]): string[] {
  return LISTED_DATA_KEYS.filter((k) => keys.includes(k)).map((k) => LISTED_DATA[k]);
}

/**
 * What a confirmation that harm is unlikely covers. The form submits this as
 * the tick box's value, so ticking other data asks for the confirmation again.
 */
export function listedDataKey(keys: string[]): string {
  return LISTED_DATA_KEYS.filter((k) => keys.includes(k)).join(",");
}

export type BreachStatus = "open" | "overdue" | "notified" | "not_required" | "closed";

export function breachStatus(b: BreachLike, now: Date): BreachStatus {
  if (b.closedAt) return "closed";
  if (b.notifiedAt) return "notified";
  if (!notificationRequired(b)) return "not_required";
  return now > notificationDeadline(b) ? "overdue" : "open";
}

export const BREACH_STATUS_LABEL: Record<BreachStatus, string> = {
  open: "Notification due",
  overdue: "Notification overdue",
  notified: "Notified",
  not_required: "Notification not required",
  closed: "Closed",
};

/** Whole hours until the deadline (negative once passed), rounded towards the deadline. */
export function hoursLeft(b: Pick<BreachLike, "role" | "discoveredAt">, now: Date): number {
  const ms = notificationDeadline(b).getTime() - now.getTime();
  return ms >= 0 ? Math.floor(ms / HOUR) : -Math.ceil(-ms / HOUR);
}

/** "41 hours" / "1 hour" / "under an hour". */
export function formatHours(hours: number): string {
  const h = Math.abs(hours);
  if (h === 0) return "under an hour";
  return `${h} hour${h === 1 ? "" : "s"}`;
}

/** Notification was (or will be) late, so the notice must explain why. */
export function notifiedLate(b: Pick<BreachLike, "role" | "discoveredAt" | "notifiedAt">): boolean {
  return Boolean(b.notifiedAt && b.notifiedAt > notificationDeadline(b));
}

/** Follow-up tasks still outstanding on an open breach. */
export function outstandingTasks(b: BreachLike): string[] {
  if (b.closedAt) return [];
  const tasks: string[] = [];
  if (b.risk === "unassessed") tasks.push("Assess the risk of harm to the people affected");
  if (notificationRequired(b) && !b.notifiedAt) tasks.push(`Notify ${NOTIFY_WHOM[roleOf(b)]}`);
  if (subjectNoticeRequired(b) && !b.subjectsNotifiedAt) tasks.push("Tell the people affected");
  return tasks;
}

// ---------------------------------------------------------------------------
// Alerts
// ---------------------------------------------------------------------------

export type BreachAlertKind = "logged" | "deadline_24h" | "overdue";

/**
 * The alert email to send now, or null. Like renewal reminders, only the most
 * urgent stage is sent: a breach logged with 10 hours left gets the 24-hour
 * warning, not the "logged" email as well. No alerts once notified, closed or
 * assessed as not notifiable.
 */
export function dueBreachAlert(b: BreachLike, now: Date, alreadySent: ReadonlySet<string>): BreachAlertKind | null {
  const status = breachStatus(b, now);
  if (status !== "open" && status !== "overdue") return null;
  const left = notificationDeadline(b).getTime() - now.getTime();
  const kind: BreachAlertKind = left < 0 ? "overdue" : left <= 24 * HOUR ? "deadline_24h" : "logged";
  return alreadySent.has(kind) ? null : kind;
}

// ---------------------------------------------------------------------------
// Draft notifications
// ---------------------------------------------------------------------------

export interface NoticeSection {
  heading: string;
  body: string;
  /** True when the section still needs information. */
  missing?: boolean;
}

export interface NoticeBreach extends BreachLike {
  kind: string;
  description: string;
  discoveryNotes: string;
  occurredAt: Date | null;
  dataSubjects: string;
  approxSubjects: number | null;
  dataCategories: string;
  sensitiveCategories: string[];
  riskNotes: string;
  measures: string;
  subjectAdvice: string;
  unauthorisedParty: string;
  contactPerson: string;
  delayReason: string;
  noSubjectNoticeReason: string;
}

const TBC = "[To be confirmed]";

function section(heading: string, body: string): NoticeSection {
  return body.trim() ? { heading, body: body.trim() } : { heading, body: TBC, missing: true };
}

function kindLabel(kind: string): string {
  return BREACH_KINDS[kind as BreachKind] ?? kind;
}

/**
 * Why the notification says affected people won't be told (reg. 38(2)), or null
 * when it needn't: they have been told, will be, or it isn't the controller's.
 */
function noSubjectNoticeGrounds(b: NoticeBreach): string | null {
  if (roleOf(b) !== "controller" || b.subjectsNotifiedAt) return null;
  const ground = NO_SUBJECT_NOTICE_GROUNDS[b.noSubjectNoticeGround as NoSubjectNoticeGround];
  const grounds = [
    b.dataUnintelligible && "The data was encrypted or otherwise unreadable to whoever got it (s.43(6)).",
    ground && `${ground}.`,
  ].filter(Boolean);
  return grounds.length > 0 ? [...grounds, b.noSubjectNoticeReason].filter(Boolean).join("\n") : null;
}

/**
 * The contents of a breach notification to the Data Commissioner (or, for a
 * processor, to the controller), following the particulars s.43 and reg. 38 ask for.
 * Gaps are marked so the organisation can send what it knows now and follow up.
 */
export function notificationSections(
  b: NoticeBreach,
  ctx: {
    orgName: string;
    certificateNumber?: string | null;
    activities: string[];
    /**
     * The whole incident log. Only entries chosen for this recipient go into the notification.
     * `role` is the breach's when the log was read, which can be after a colleague changed it.
     */
    log: { createdAt: Date; note: string; inNotice: boolean; role: string }[];
    now: Date;
  },
): NoticeSection[] {
  const affected = [
    b.dataSubjects && `People affected: ${b.dataSubjects}`,
    `Approximate number: ${b.approxSubjects ?? "not yet known"}`,
    b.dataCategories && `Personal data involved: ${b.dataCategories}`,
    b.sensitiveCategories.length > 0 && `Sensitive personal data: ${b.sensitiveCategories.join(", ")}`,
    b.listedData.length > 0 &&
      `Data taken to carry a real risk of harm (reg. 37 and Second Schedule): ${listedDataLabels(b.listedData).join("; ")}`,
    b.dataUnintelligible && "The data was encrypted or otherwise unintelligible to the unauthorised party.",
    ctx.activities.length > 0 && `Processing activities affected: ${ctx.activities.join(", ")}`,
  ].filter(Boolean) as string[];

  const sections: NoticeSection[] = [
    {
      heading: "Organisation",
      body: [ctx.orgName, ctx.certificateNumber && `ODPC registration certificate ${ctx.certificateNumber}`]
        .filter(Boolean)
        .join("\n"),
    },
    {
      heading: "Nature of the breach",
      body: [
        `Type: ${kindLabel(b.kind)}`,
        `Occurred: ${b.occurredAt ? formatDateTime(b.occurredAt) : "not yet known"}`,
        "",
        b.description,
      ].join("\n"),
    },
    {
      heading: "How we became aware",
      body: [`Became aware: ${formatDateTime(b.discoveredAt)}`, "", b.discoveryNotes.trim() || TBC].join("\n"),
      missing: !b.discoveryNotes.trim(),
    },
    { heading: "Data and people affected", body: affected.join("\n"), missing: !b.dataSubjects || !b.dataCategories },
    section("Likely consequences", b.riskNotes),
    section(
      "Steps taken since we became aware",
      ctx.log
        .filter((u) => u.inNotice && u.role === b.role)
        .sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime())
        .map((u) => `${formatDateTime(u.createdAt)}: ${u.note}`)
        .join("\n"),
    ),
    section("Measures taken or proposed", b.measures),
    section("Recommended steps for affected people", b.subjectAdvice),
    // "Not known" is a complete answer here, so it isn't flagged as a gap.
    { heading: "Identity of the unauthorised party", body: b.unauthorisedParty.trim() || "Not known" },
    section("Contact person", b.contactPerson),
  ];
  const grounds = noSubjectNoticeGrounds(b);
  if (grounds) sections.push({ heading: "Why affected people are not being told", body: grounds });
  if (notifiedLate(b) || (!b.notifiedAt && ctx.now > notificationDeadline(b))) {
    sections.push(section("Reasons for the delay", b.delayReason));
  }
  return sections;
}

/** A plain-language notice to the people affected. */
export function subjectNoticeSections(b: NoticeBreach, ctx: { orgName: string }): NoticeSection[] {
  const data = [b.dataCategories, b.sensitiveCategories.join(", ")].filter(Boolean).join(", ");
  return [
    {
      heading: "What happened",
      body: `On ${formatDateTime(b.discoveredAt)} ${ctx.orgName} became aware of a personal data breach. ${b.description}`,
    },
    section("What information was involved", data),
    section("What we are doing", b.measures),
    section("What you can do", b.subjectAdvice),
    section("Who to contact", b.contactPerson),
  ];
}
