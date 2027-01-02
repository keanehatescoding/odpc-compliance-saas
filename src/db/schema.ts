import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgSequence,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { AI_RISK_KEYS, type AiRisk } from "../lib/ai-use";
import { AUTOMATED_DECISION_GROUND_KEYS, type AutomatedDecisionGround } from "../lib/automated-decision";
import { BREACH_KIND_KEYS, BREACH_RISK_KEYS, NO_SUBJECT_NOTICE_GROUND_KEYS } from "../lib/breach";
import { COMPLAINT_KIND_KEYS } from "../lib/complaint";
import { INTERNAL_COMPLAINT_KIND_KEYS } from "../lib/internal-complaint";
import { CONSENT_METHOD_KEYS } from "../lib/consent";
import { MARKETING_GROUND_KEYS, type MarketingGround } from "../lib/direct-marketing";
import { INDIRECT_COLLECTION_GROUND_KEYS, type IndirectCollectionGround } from "../lib/indirect-collection";
import { KENYA_DATA_PURPOSE_KEYS, KENYA_HOSTING_KEYS, type KenyaDataPurpose, type KenyaHosting } from "../lib/data-localisation";
import {
  HEALTH_CATEGORY,
  HEALTH_DATA_CONDITION_KEYS,
  type HealthDataCondition,
  SENSITIVE_DATA_GROUND_KEYS,
  type SensitiveDataGround,
} from "../lib/sensitive-data";
import { STORED_METHODS, STORED_REASONS } from "../lib/disposal";
import { LIKELIHOOD_KEYS, SEVERITY_KEYS } from "../lib/dpia";
import { LIA_OUTCOME_KEYS } from "../lib/lia";
import { SHARING_DIRECTION_KEYS, SHARING_FREQUENCY_KEYS } from "../lib/sharing";
import { TRANSFER_BASIS_KEYS } from "../lib/transfer";
import { POLICY_KIND_KEYS } from "../lib/policy";
import { RETENTION_UNIT_KEYS, type RetentionUnit } from "../lib/retention";
import { BILLING_INTERVAL_KEYS, TRIAL_DAYS } from "../lib/plans";
import { DPO_TYPE_KEYS } from "../lib/dpo";
import { LAWFUL_BASIS_KEYS, ORG_KIND_KEYS, ORG_SIZE_KEYS, SECTOR_KEYS } from "../lib/dpa";
import type { SavedAnswers } from "../lib/saved-registration-check";
import { SERVICE_KEYS, SERVICE_ORDER_STATUS_KEYS } from "../lib/services";
import { REQUEST_KIND_KEYS, REQUEST_OUTCOME_KEYS, THIRD_PARTY_ANSWER_KEYS } from "../lib/subject-request";

export const sectorEnum = pgEnum("sector", SECTOR_KEYS as [string, ...string[]]);
export const dpoTypeEnum = pgEnum("dpo_type", DPO_TYPE_KEYS as [string, ...string[]]);
export const orgKindEnum = pgEnum("org_kind", ORG_KIND_KEYS as [string, ...string[]]);
export const orgSizeEnum = pgEnum("org_size", ORG_SIZE_KEYS as [string, ...string[]]);
export const memberRoleEnum = pgEnum("member_role", ["owner", "admin", "member"]);
export const registrationRoleEnum = pgEnum("registration_role", ["controller", "processor"]);
export const lawfulBasisEnum = pgEnum("lawful_basis", LAWFUL_BASIS_KEYS as [string, ...string[]]);
export const breachKindEnum = pgEnum("breach_kind", BREACH_KIND_KEYS as [string, ...string[]]);
export const consentMethodEnum = pgEnum("consent_method", CONSENT_METHOD_KEYS as [string, ...string[]]);
export const disposalMethodEnum = pgEnum("disposal_method", STORED_METHODS as unknown as [string, ...string[]]);
export const disposalReasonEnum = pgEnum("disposal_reason", STORED_REASONS as unknown as [string, ...string[]]);
export const retentionUnitEnum = pgEnum("retention_unit", RETENTION_UNIT_KEYS as [RetentionUnit, ...RetentionUnit[]]);
export const automatedDecisionGroundEnum = pgEnum(
  "automated_decision_ground",
  AUTOMATED_DECISION_GROUND_KEYS as [AutomatedDecisionGround, ...AutomatedDecisionGround[]],
);
export const aiRiskEnum = pgEnum("ai_risk", AI_RISK_KEYS as [AiRisk, ...AiRisk[]]);
export const marketingGroundEnum = pgEnum("marketing_ground", MARKETING_GROUND_KEYS as [MarketingGround, ...MarketingGround[]]);
export const sensitiveDataGroundEnum = pgEnum("sensitive_data_ground", SENSITIVE_DATA_GROUND_KEYS as [SensitiveDataGround, ...SensitiveDataGround[]]);
export const healthDataConditionEnum = pgEnum("health_data_condition", HEALTH_DATA_CONDITION_KEYS as [HealthDataCondition, ...HealthDataCondition[]]);
export const indirectCollectionGroundEnum = pgEnum(
  "indirect_collection_ground",
  INDIRECT_COLLECTION_GROUND_KEYS as [IndirectCollectionGround, ...IndirectCollectionGround[]],
);
export const kenyaDataPurposeEnum = pgEnum("kenya_data_purpose", KENYA_DATA_PURPOSE_KEYS as [KenyaDataPurpose, ...KenyaDataPurpose[]]);
export const kenyaHostingEnum = pgEnum("kenya_hosting", KENYA_HOSTING_KEYS as [KenyaHosting, ...KenyaHosting[]]);
export const policyKindEnum = pgEnum("policy_kind", POLICY_KIND_KEYS as [string, ...string[]]);
export const liaOutcomeEnum = pgEnum("lia_outcome", LIA_OUTCOME_KEYS as [string, ...string[]]);
export const transferBasisEnum = pgEnum("transfer_basis", TRANSFER_BASIS_KEYS as [string, ...string[]]);
export const sharingDirectionEnum = pgEnum("sharing_direction", SHARING_DIRECTION_KEYS as [string, ...string[]]);
export const sharingFrequencyEnum = pgEnum("sharing_frequency", SHARING_FREQUENCY_KEYS as [string, ...string[]]);
export const breachRiskEnum = pgEnum("breach_risk", BREACH_RISK_KEYS as [string, ...string[]]);
export const noSubjectNoticeGroundEnum = pgEnum("no_subject_notice_ground", NO_SUBJECT_NOTICE_GROUND_KEYS as [string, ...string[]]);
export const likelihoodEnum = pgEnum("risk_likelihood", LIKELIHOOD_KEYS as [string, ...string[]]);
export const severityEnum = pgEnum("risk_severity", SEVERITY_KEYS as [string, ...string[]]);
export const requestKindEnum = pgEnum("subject_request_kind", REQUEST_KIND_KEYS as [string, ...string[]]);
export const requestOutcomeEnum = pgEnum("subject_request_outcome", REQUEST_OUTCOME_KEYS as [string, ...string[]]);
export const thirdPartyAnswerEnum = pgEnum("third_party_answer", THIRD_PARTY_ANSWER_KEYS as [string, ...string[]]);
export const complaintKindEnum = pgEnum("complaint_kind", COMPLAINT_KIND_KEYS as [string, ...string[]]);
export const internalComplaintKindEnum = pgEnum("internal_complaint_kind", INTERNAL_COMPLAINT_KIND_KEYS as [string, ...string[]]);
export const billingIntervalEnum = pgEnum("billing_interval", BILLING_INTERVAL_KEYS as [string, ...string[]]);
export const paymentStatusEnum = pgEnum("payment_status", ["pending", "succeeded", "failed"]);
export const paymentKindEnum = pgEnum("payment_kind", ["subscription", "service"]);
export const serviceEnum = pgEnum("service", SERVICE_KEYS as [string, ...string[]]);
export const serviceOrderStatusEnum = pgEnum("service_order_status", SERVICE_ORDER_STATUS_KEYS as [string, ...string[]]);
export const etimsInvoiceStatusEnum = pgEnum("etims_invoice_status", ["pending", "signed", "failed"]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    // Null until the user opens the link emailed to them; the app is gated on it.
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    // The terms (TERMS_VERSION in lib/legal) agreed to at signup. Null for
    // accounts made before signup asked.
    termsVersion: text("terms_version"),
    termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex("users_email_lower_idx").on(sql`lower(${t.email})`)],
);

export const sessions = pgTable(
  "sessions",
  {
    // SHA-256 of the cookie token; the raw token is never stored.
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    // SHA-256 of the emailed token; the raw token is never stored.
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // The address the link was sent to. Resetting verifies the email, so the
    // link only works if the user still has it.
    email: text("email").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("password_reset_tokens_user_idx").on(t.userId)],
);

export const emailVerificationTokens = pgTable(
  "email_verification_tokens",
  {
    // SHA-256 of the emailed token; the raw token is never stored.
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // The address the link was sent to. Verifying only counts if the user still has it.
    email: text("email").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("email_verification_tokens_user_idx").on(t.userId)],
);

/** Fixed-window counters for login, signup and password-reset attempts. */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  },
  (t) => [index("rate_limits_window_idx").on(t.windowStart)],
);

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  sector: sectorEnum("sector").notNull(),
  // Public bodies and charities pay the ODPC a flat fee; size sets everyone else's.
  kind: orgKindEnum("kind").notNull().default("private"),
  size: orgSizeEnum("size").notNull(),
  kraPin: text("kra_pin"),
  // Answers to the registration check, and the day they were given. Null until
  // someone saves one. Read them with savedCheck in lib/saved-registration-check.
  registrationCheck: jsonb("registration_check").$type<SavedAnswers>(),
  registrationCheckedOn: date("registration_checked_on", { mode: "string" }),
  // Where renewal reminders go. Falls back to owners' emails when empty.
  reminderEmail: text("reminder_email"),
  // How people reach the organisation about their personal data. Printed in
  // its privacy notice (s.29(e) of the Act asks for the controller's contacts).
  privacyContact: text("privacy_contact"),
  privacyEmail: text("privacy_email"),
  privacyPhone: text("privacy_phone"),
  address: text("address"),
  // The data protection officer (s.24 of the Act). Designating one is null
  // until someone says whether the organisation has. The contact details are
  // published in the privacy notice and sent to the Data Commissioner (s.24(6));
  // dpoNotifiedOn is when they were last sent, and dpoDetailsChangedOn, set by
  // the app, when they last changed, so new details not yet sent show up.
  dpoDesignated: boolean("dpo_designated"),
  dpoName: text("dpo_name"),
  dpoEmail: text("dpo_email"),
  dpoPhone: text("dpo_phone"),
  // The ODPC's contact form asks for these two as well.
  dpoJobTitle: text("dpo_job_title"),
  dpoType: dpoTypeEnum("dpo_type"),
  dpoAppointedOn: date("dpo_appointed_on", { mode: "string" }),
  dpoNotifiedOn: date("dpo_notified_on", { mode: "string" }),
  dpoDetailsChangedOn: date("dpo_details_changed_on", { mode: "string" }),
  // New organisations start with a free trial. Existing ones got theirs when billing launched.
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true })
    .notNull()
    .default(sql.raw(`now() + interval '${TRIAL_DAYS} days'`)),
  // End of the last paid period. Each payment extends it; null until the first one.
  paidUntil: timestamp("paid_until", { withTimezone: true }),
  // Set while the saved card should be charged for another period when this
  // one ends; null when automatic renewal is off.
  autoRenewInterval: billingIntervalEnum("auto_renew_interval"),
  // Set when an owner deletes the organisation. Its records and team are gone;
  // the row stays with its payments, which tax law says to keep (see lib/account).
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps,
});

/** Receipt numbers, issued in order as payments are credited. */
export const receiptNumberSeq = pgSequence("receipt_number_seq");

/**
 * A payment through Paystack, for the subscription or a one-off service.
 * Created as pending when checkout starts; Paystack's webhook (or the return
 * from checkout) marks it succeeded once, extending the organisation's paid
 * period or marking its service order paid.
 */
export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    // Our reference, sent to Paystack and echoed back in its webhook.
    reference: text("reference").notNull(),
    kind: paymentKindEnum("kind").notNull().default("subscription"),
    // Set for subscription payments only.
    interval: billingIntervalEnum("interval"),
    // Set for service payments only.
    service: serviceEnum("service"),
    // Expected amount in subunits (cents), fixed when checkout starts.
    amount: integer("amount").notNull(),
    currency: text("currency").notNull(),
    status: paymentStatusEnum("status").notNull().default("pending"),
    // Paystack's channel, e.g. "card" or "mobile_money".
    channel: text("channel"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    periodStart: timestamp("period_start", { withTimezone: true }),
    periodEnd: timestamp("period_end", { withTimezone: true }),
    // Set when credited. The name and KRA PIN are copied from the organisation
    // then, so a receipt doesn't change if they are edited later.
    receiptNumber: integer("receipt_number"),
    billedName: text("billed_name"),
    billedKraPin: text("billed_kra_pin"),
    // The payer agreed to save their card for automatic renewal. Only acted on
    // if they pay by card and Paystack says the card can be charged again.
    saveCard: boolean("save_card").notNull().default(false),
    startedBy: uuid("started_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("payments_reference_idx").on(t.reference),
    uniqueIndex("payments_receipt_number_idx").on(t.receiptNumber),
    index("payments_org_idx").on(t.orgId, t.createdAt),
    check("payments_interval_check", sql`(${t.kind} = 'subscription') = (${t.interval} is not null)`),
    check("payments_service_check", sql`(${t.kind} = 'service') = (${t.service} is not null)`),
  ],
);

/**
 * A one-off service an organisation has asked for. Created with its payment
 * when checkout starts, and goes away with it if that checkout is never paid.
 * Kinga staff move it on at /staff/orders or with `npm run service-order`.
 */
export const serviceOrders = pgTable(
  "service_orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    // The payment says which service and what it cost.
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id, { onDelete: "cascade" }),
    status: serviceOrderStatusEnum("status").notNull().default("awaiting_payment"),
    // What the customer wants covered.
    notes: text("notes"),
    requestedBy: uuid("requested_by").references(() => users.id, { onDelete: "set null" }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex("service_orders_payment_idx").on(t.paymentId), index("service_orders_org_idx").on(t.orgId, t.createdAt)],
);

/**
 * The card an organisation renews with: a Paystack authorization that can be
 * charged again. One per organisation; saving another replaces it.
 */
export const savedCards = pgTable(
  "saved_cards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    authorizationCode: text("authorization_code").notNull(),
    // The Paystack customer the card belongs to; charges must use it.
    email: text("email").notNull(),
    brand: text("brand"),
    last4: text("last4"),
    expMonth: integer("exp_month"),
    expYear: integer("exp_year"),
    savedBy: uuid("saved_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("saved_cards_org_idx").on(t.orgId)],
);

/**
 * Each automatic renewal charge, claimed before it is made, keyed by the
 * access end date it renews, so two jobs can't charge the same period twice.
 */
export const renewalAttempts = pgTable(
  "renewal_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    // 1, 2 or 3.
    attempt: integer("attempt").notNull(),
    paymentId: uuid("payment_id").references(() => payments.id, { onDelete: "set null" }),
    // Why it failed, from Paystack, if it did.
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("renewal_attempts_unique_idx").on(t.orgId, t.endsAt, t.attempt)],
);

/** One row per billing email, keyed by the access end date it was about, so paying starts a fresh set. */
export const billingAlertLog = pgTable(
  "billing_alert_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    recipients: text("recipients").array().notNull(),
    // A run claims the email before sending it, and marks it sent once the mail
    // server has taken it, with the recipients it accepted. No sent_at means
    // it's being sent, or the run died first (see alert-delivery.ts). Claims
    // set sent_at to null explicitly: its default marks a row sent, as the
    // code from before claims expects when it inserts one mid-deploy.
    claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull().defaultNow(),
    sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [uniqueIndex("billing_alert_log_unique_idx").on(t.orgId, t.kind, t.endsAt)],
);

/**
 * A change to the Terms, DPA, Privacy Notice, sub-processors or prices, which
 * owners are emailed about before it takes effect (scripts/legal-notice.ts).
 */
export const legalNotices = pgTable("legal_notices", {
  id: uuid("id").primaryKey().defaultRandom(),
  // The day the change applies, in Nairobi.
  effectiveOn: date("effective_on").notNull(),
  // What's changing, as written in the email.
  summary: text("summary").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * One row per owner emailed about a notice, so each is told once, including owners who join before it takes effect.
 * A row with no sent_at is a run's claim on the email; another run takes it over once it's old enough.
 */
export const legalNoticeLog = pgTable(
  "legal_notice_log",
  {
    noticeId: uuid("notice_id")
      .notNull()
      .references(() => legalNotices.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull().defaultNow(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.noticeId, t.userId] })],
);

export const memberships = pgTable(
  "memberships",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    role: memberRoleEnum("role").notNull().default("member"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.orgId] }), index("memberships_org_idx").on(t.orgId)],
);

/** A pending invitation to join an organisation. Accepting it deletes the row. */
export const invitations = pgTable(
  "invitations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // SHA-256 of the emailed token; the raw token is never stored.
    tokenHash: text("token_hash").notNull(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    // Only someone who can read mail at this address can accept.
    email: text("email").notNull(),
    role: memberRoleEnum("role").notNull(),
    invitedBy: uuid("invited_by").references(() => users.id, { onDelete: "set null" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("invitations_token_idx").on(t.tokenHash),
    // One pending invitation per address per organisation; inviting again replaces it.
    uniqueIndex("invitations_org_email_idx").on(t.orgId, sql`lower(${t.email})`),
  ],
);

/** An ODPC registration certificate (one per role the organisation holds). */
export const registrations = pgTable(
  "registrations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    role: registrationRoleEnum("role").notNull(),
    certificateNumber: text("certificate_number"),
    appliedOn: date("applied_on", { mode: "string" }),
    issuedOn: date("issued_on", { mode: "string" }),
    expiresOn: date("expires_on", { mode: "string" }),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [uniqueIndex("registrations_org_role_idx").on(t.orgId, t.role)],
);

/**
 * One row per reminder sent. The unique key (registration, expiry, threshold)
 * makes the reminder job idempotent, and a renewed certificate (new expiry)
 * starts a fresh set of reminders.
 */
export const reminderLog = pgTable(
  "reminder_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    expiresOn: date("expires_on", { mode: "string" }).notNull(),
    thresholdDays: integer("threshold_days").notNull(),
    recipients: text("recipients").array().notNull(),
    // A run claims the email before sending it, and marks it sent once the mail
    // server has taken it, with the recipients it accepted. No sent_at means
    // it's being sent, or the run died first (see alert-delivery.ts). Claims
    // set sent_at to null explicitly: its default marks a row sent, as the
    // code from before claims expects when it inserts one mid-deploy.
    claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull().defaultNow(),
    sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [uniqueIndex("reminder_log_unique_idx").on(t.registrationId, t.expiresOn, t.thresholdDays)],
);

/** One entry in the Record of Processing Activities. */
export const processingActivities = pgTable(
  "processing_activities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    purpose: text("purpose").notNull(),
    lawfulBasis: lawfulBasisEnum("lawful_basis").notNull(),
    // Whether the organisation decides why and how this data is used, or handles it for someone who does.
    // Null until someone has said which: activities recorded before the question was asked.
    role: registrationRoleEnum("role"),
    // Whether people must give the data, and what happens if they don't (s.29(g) and (h)).
    provision: text("provision").notNull().default(""),
    dataSubjects: text("data_subjects").array().notNull().default(sql`'{}'::text[]`),
    dataCategories: text("data_categories").array().notNull().default(sql`'{}'::text[]`),
    sensitiveCategories: text("sensitive_categories").array().notNull().default(sql`'{}'::text[]`),
    // What allows the sensitive data to be processed (ss.44-46 of the Act). The
    // details are empty unless the activity involves some. Null until someone says.
    sensitiveDataGround: sensitiveDataGroundEnum("sensitive_data_ground"),
    // What the ground rests on: the law, the claim, where it was made public.
    sensitiveDataBasis: text("sensitive_data_basis").notNull().default(""),
    // Who handles data about people's health (s.46). Null unless the activity involves it.
    healthDataCondition: healthDataConditionEnum("health_data_condition"),
    // How the sensitive data is protected and kept apart from the rest (reg. 32(i)).
    sensitiveDataSafeguards: text("sensitive_data_safeguards").notNull().default(""),
    // Data collected from someone other than the person it's about (s.28 of the
    // Act, reg. 6 of the General Regulations). The details are empty unless it is.
    indirectCollection: boolean("indirect_collection").notNull().default(false),
    // Where it comes from: other people, databases, cameras, browsing, biometrics (reg. 6(1)).
    indirectSources: text("indirect_sources").notNull().default(""),
    // What s.28(2) allows it under. Empty until someone says.
    indirectCollectionGrounds: indirectCollectionGroundEnum("indirect_collection_grounds")
      .array()
      .notNull()
      .default(sql`'{}'`),
    // How people are told within 14 days (reg. 6(3)).
    indirectCollectionNotice: text("indirect_collection_notice").notNull().default(""),
    recipients: text("recipients").notNull().default(""),
    crossBorder: boolean("cross_border").notNull().default(false),
    transferCountries: text("transfer_countries").notNull().default(""),
    transferSafeguards: text("transfer_safeguards").notNull().default(""),
    // Data that has to be kept in Kenya (s.50 of the Act, reg. 26 of the General
    // Regulations). The purpose in reg. 26(2) the activity serves, null when
    // none does; the details are empty unless one does.
    kenyaDataPurpose: kenyaDataPurposeEnum("kenya_data_purpose"),
    // Processed through a server and data centre in Kenya, or a serving copy kept in one (reg. 26(1)). Null until someone says.
    kenyaHosting: kenyaHostingEnum("kenya_hosting"),
    // The data centre in Kenya, and for a serving copy how it's kept current.
    kenyaDataCentre: text("kenya_data_centre").notNull().default(""),
    // In the organisation's own words, as the privacy notice shows it.
    retentionPeriod: text("retention_period").notNull(),
    // The same period as a length Kinga can count with, such as 7 years from
    // "the end of employment". Both null when it has no fixed length.
    retentionLength: integer("retention_length"),
    retentionUnit: retentionUnitEnum("retention_unit"),
    retentionFrom: text("retention_from").notNull().default(""),
    securityMeasures: text("security_measures").notNull().default(""),
    systems: text("systems").notNull().default(""),
    owner: text("owner").notNull().default(""),
    largeScale: boolean("large_scale").notNull().default(false),
    systematicMonitoring: boolean("systematic_monitoring").notNull().default(false),
    // The other kinds of processing reg. 49(1) of the General Regulations
    // considers high risk, each enough on its own to need a DPIA.
    // Used on a large scale for a purpose other than the one it was collected for (reg. 49(1)(b)).
    largeScaleReuse: boolean("large_scale_reuse").notNull().default(false),
    // Datasets from different sources, processed for different purposes, are combined, linked or cross-referenced (reg. 49(1)(f)).
    combinesDatasets: boolean("combines_datasets").notNull().default(false),
    // Data about vulnerable groups other than children (reg. 49(1)(e)).
    vulnerableGroups: boolean("vulnerable_groups").notNull().default(false),
    // New technology, or a new way of organising the work, is used or applied innovatively (reg. 49(1)(i)).
    newTechnology: boolean("new_technology").notNull().default(false),
    // The processing prevents people from exercising a right (reg. 49(1)(j)).
    limitsRights: boolean("limits_rights").notNull().default(false),
    // Something about the processing changed in a way that may raise the risk to people (reg. 49(1)(d)).
    riskIncreased: boolean("risk_increased").notNull().default(false),
    // Children's data (s.33 of the Act, reg. 13(2) of the General Regulations).
    // The details are empty unless the activity involves children.
    involvesChildren: boolean("involves_children").notNull().default(false),
    // How a child's data is told apart, such as a date of birth checked against a birth certificate (s.33(2)).
    childAgeCheck: text("child_age_check").notNull().default(""),
    // Only counselling or child protection services for children, so parental consent may not be needed (s.33(4)).
    childCounselling: boolean("child_counselling").notNull().default(false),
    // How a parent or guardian consents, and how they're identified (s.33(1)(a); reg. 13(2)(a)).
    parentalConsent: text("parental_consent").notNull().default(""),
    // How the processing protects the child, and how parents are told the risks and safeguards (s.33(1)(b); reg. 13(2)(c)).
    childSafeguards: text("child_safeguards").notNull().default(""),
    // Decisions about people taken by automated means alone, with legal or
    // similarly significant effects (s.35 of the Act, reg. 22 of the General
    // Regulations). The details are empty unless the activity takes them.
    automatedDecisions: boolean("automated_decisions").notNull().default(false),
    // What s.35(2) allows them under. Null until someone says.
    automatedDecisionGround: automatedDecisionGroundEnum("automated_decision_ground"),
    automatedDecisionLogic: text("automated_decision_logic").notNull().default(""),
    automatedDecisionReview: text("automated_decision_review").notNull().default(""),
    automatedDecisionChecks: text("automated_decision_checks").notNull().default(""),
    // Artificial intelligence, including as a feature of wider software (the
    // ODPC's 2026 guidance note). The details are empty unless it's used.
    usesAi: boolean("uses_ai").notNull().default(false),
    aiSystem: text("ai_system").notNull().default(""),
    // Null until someone decides.
    aiRisk: aiRiskEnum("ai_risk"),
    aiNotice: text("ai_notice").notNull().default(""),
    aiTrainingData: text("ai_training_data").notNull().default(""),
    aiReviewer: text("ai_reviewer").notNull().default(""),
    // When it was last checked that the AI works as it should and treats people fairly.
    aiAssessedOn: date("ai_assessed_on", { mode: "string" }),
    // Personal data used for direct marketing (s.37 of the Act, regs. 14-18 of
    // the General Regulations). The details are empty unless it is.
    directMarketing: boolean("direct_marketing").notNull().default(false),
    // What s.37(1) allows it under. Null until someone says.
    marketingGround: marketingGroundEnum("marketing_ground"),
    marketingChannels: text("marketing_channels").notNull().default(""),
    marketingOptOut: text("marketing_opt_out").notNull().default(""),
    marketingOptOutRecords: text("marketing_opt_out_records").notNull().default(""),
    templateId: text("template_id"),
    ...timestamps,
  },
  (t) => [
    index("processing_activities_org_idx").on(t.orgId),
    uniqueIndex("processing_activities_org_template_idx").on(t.orgId, t.templateId),
    check("processing_activities_retention_check", sql`(${t.retentionLength} is null) = (${t.retentionUnit} is null)`),
    check("processing_activities_retention_length_positive", sql`${t.retentionLength} > 0`),
    check(
      "processing_activities_automated_decision_check",
      sql`${t.automatedDecisions} or (${t.automatedDecisionGround} is null and ${t.automatedDecisionLogic} = '' and ${t.automatedDecisionReview} = '' and ${t.automatedDecisionChecks} = '')`,
    ),
    check(
      "processing_activities_ai_use_check",
      sql`${t.usesAi} or (${t.aiSystem} = '' and ${t.aiRisk} is null and ${t.aiNotice} = '' and ${t.aiTrainingData} = '' and ${t.aiReviewer} = '' and ${t.aiAssessedOn} is null)`,
    ),
    check(
      "processing_activities_direct_marketing_check",
      sql`${t.directMarketing} or (${t.marketingGround} is null and ${t.marketingChannels} = '' and ${t.marketingOptOut} = '' and ${t.marketingOptOutRecords} = '')`,
    ),
    check(
      "processing_activities_sensitive_data_check",
      sql`cardinality(${t.sensitiveCategories}) > 0 or (${t.sensitiveDataGround} is null and ${t.sensitiveDataBasis} = '' and ${t.sensitiveDataSafeguards} = '')`,
    ),
    check(
      "processing_activities_children_data_check",
      sql`${t.involvesChildren} or (${t.childAgeCheck} = '' and not ${t.childCounselling} and ${t.parentalConsent} = '' and ${t.childSafeguards} = '')`,
    ),
    check(
      "processing_activities_indirect_collection_check",
      sql`${t.indirectCollection} or (${t.indirectSources} = '' and cardinality(${t.indirectCollectionGrounds}) = 0 and ${t.indirectCollectionNotice} = '')`,
    ),
    check(
      "processing_activities_data_localisation_check",
      sql`${t.kenyaDataPurpose} is not null or (${t.kenyaHosting} is null and ${t.kenyaDataCentre} = '')`,
    ),
    check(
      "processing_activities_health_data_check",
      sql`${t.healthDataCondition} is null or ${sql.raw(`'${HEALTH_CATEGORY}'`)} = any(${t.sensitiveCategories})`,
    ),
  ],
);

/**
 * A personal data breach (s.43 of the Act). The notification clock starts at
 * `discoveredAt`: 72 hours to notify the ODPC when the organisation is the
 * controller, 48 hours to notify the controller when it is a processor.
 */
export const breaches = pgTable(
  "breaches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    kind: breachKindEnum("kind").notNull(),
    // Whether the organisation holds this data as controller or processor.
    role: registrationRoleEnum("role").notNull().default("controller"),
    description: text("description").notNull(),
    // The circumstances in which the organisation found out (reg. 38(1)(a)).
    discoveryNotes: text("discovery_notes").notNull().default(""),
    occurredAt: timestamp("occurred_at", { withTimezone: true }),
    discoveredAt: timestamp("discovered_at", { withTimezone: true }).notNull(),
    dataSubjects: text("data_subjects").notNull().default(""),
    approxSubjects: integer("approx_subjects"),
    dataCategories: text("data_categories").notNull().default(""),
    sensitiveCategories: text("sensitive_categories").array().notNull().default(sql`'{}'::text[]`),
    // Encrypted or otherwise unintelligible to whoever got it.
    dataUnintelligible: boolean("data_unintelligible").notNull().default(false),
    // Data reg. 37 takes to carry a real risk of harm: keys of LISTED_DATA in
    // src/lib/breach.ts. Empty with `listedDataNone` false means nobody has said.
    listedData: text("listed_data").array().notNull().default(sql`'{}'::text[]`),
    listedDataNone: boolean("listed_data_none").notNull().default(false),
    // Assessed as unlikely to cause harm although listed data was exposed.
    unlikelyConfirmed: boolean("unlikely_confirmed").notNull().default(false),
    risk: breachRiskEnum("risk").notNull().default("unassessed"),
    riskNotes: text("risk_notes").notNull().default(""),
    measures: text("measures").notNull().default(""),
    subjectAdvice: text("subject_advice").notNull().default(""),
    unauthorisedParty: text("unauthorised_party").notNull().default(""),
    contactPerson: text("contact_person").notNull().default(""),
    // The ODPC (as controller) or the controller (as processor).
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    notificationRef: text("notification_ref").notNull().default(""),
    delayReason: text("delay_reason").notNull().default(""),
    subjectsNotifiedAt: timestamp("subjects_notified_at", { withTimezone: true }),
    subjectsNotifiedHow: text("subjects_notified_how").notNull().default(""),
    // Why affected people won't be told, for the notification to the ODPC (reg. 38(2)).
    noSubjectNoticeGround: noSubjectNoticeGroundEnum("no_subject_notice_ground"),
    noSubjectNoticeReason: text("no_subject_notice_reason").notNull().default(""),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    lessons: text("lessons").notNull().default(""),
    reportedBy: uuid("reported_by").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("breaches_org_idx").on(t.orgId)],
);

/** RoPA activities a breach affected. */
export const breachActivities = pgTable(
  "breach_activities",
  {
    breachId: uuid("breach_id")
      .notNull()
      .references(() => breaches.id, { onDelete: "cascade" }),
    activityId: uuid("activity_id")
      .notNull()
      .references(() => processingActivities.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.breachId, t.activityId] })],
);

/** The incident log: timestamped notes on what was found and done. */
export const breachUpdates = pgTable(
  "breach_updates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    breachId: uuid("breach_id")
      .notNull()
      .references(() => breaches.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    note: text("note").notNull(),
    // Whether someone chose to put it in the draft notification. Off by default, as notes can be private.
    inNotice: boolean("in_notice").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("breach_updates_breach_idx").on(t.breachId, t.createdAt)],
);

/** One row per breach alert email, so each kind goes out once per breach. */
export const breachAlertLog = pgTable(
  "breach_alert_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    breachId: uuid("breach_id")
      .notNull()
      .references(() => breaches.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    recipients: text("recipients").array().notNull(),
    // A run claims the email before sending it, and marks it sent once the mail
    // server has taken it, with the recipients it accepted. No sent_at means
    // it's being sent, or the run died first (see alert-delivery.ts). Claims
    // set sent_at to null explicitly: its default marks a row sent, as the
    // code from before claims expects when it inserts one mid-deploy.
    claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull().defaultNow(),
    sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [uniqueIndex("breach_alert_log_unique_idx").on(t.breachId, t.kind)],
);

/**
 * A Data Protection Impact Assessment (s.31). Usually covers one RoPA
 * activity; a DPIA for processing that hasn't started yet has no activity.
 */
export const dpias = pgTable(
  "dpias",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    activityId: uuid("activity_id").references(() => processingActivities.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    templateId: text("template_id"),
    description: text("description").notNull().default(""),
    purposes: text("purposes").notNull().default(""),
    necessity: text("necessity").notNull().default(""),
    consultation: text("consultation").notNull().default(""),
    conclusion: text("conclusion").notNull().default(""),
    assessor: text("assessor").notNull().default(""),
    approvedBy: text("approved_by").notNull().default(""),
    approvedOn: date("approved_on", { mode: "string" }),
    reviewOn: date("review_on", { mode: "string" }),
    // When it was last reviewed since its approval. Null until the first review.
    reviewedOn: date("reviewed_on", { mode: "string" }),
    // When the DPIA was sent to the Data Commissioner, which starts the 60 days of reg. 52(3).
    odpcConsultedOn: date("odpc_consulted_on", { mode: "string" }),
    // When the ODPC first replied, and what it said. Set together.
    odpcRepliedOn: date("odpc_replied_on", { mode: "string" }),
    odpcReply: text("odpc_reply").notNull().default(""),
    // Risk factors the linked activity gained since this DPIA was last checked
    // against it. Kept until someone confirms the DPIA covers them.
    newRiskFactors: text("new_risk_factors").array().notNull().default(sql`'{}'::text[]`),
    // When it last gained one, so each time earns its own review reminder. Null if that was before reminders existed.
    newRisksAt: timestamp("new_risks_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    index("dpias_org_idx").on(t.orgId),
    // One DPIA per activity; reassessing means updating it.
    uniqueIndex("dpias_activity_idx").on(t.activityId),
  ],
);

/** A risk to data subjects identified in a DPIA, before and after mitigation. */
export const dpiaRisks = pgTable(
  "dpia_risks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dpiaId: uuid("dpia_id")
      .notNull()
      .references(() => dpias.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    description: text("description").notNull(),
    likelihood: likelihoodEnum("likelihood").notNull(),
    severity: severityEnum("severity").notNull(),
    mitigation: text("mitigation").notNull().default(""),
    residualLikelihood: likelihoodEnum("residual_likelihood").notNull(),
    residualSeverity: severityEnum("residual_severity").notNull(),
  },
  (t) => [index("dpia_risks_dpia_idx").on(t.dpiaId, t.position)],
);

/**
 * A request from a data subject exercising their rights: access, correction,
 * erasure and so on. The response deadline runs in calendar days from
 * `receivedOn`, by kind (see lib/subject-request).
 */
export const subjectRequests = pgTable(
  "subject_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    kind: requestKindEnum("kind").notNull(),
    receivedOn: date("received_on", { mode: "string" }).notNull(),
    requesterName: text("requester_name").notNull(),
    requesterContact: text("requester_contact").notNull().default(""),
    // Someone acting for the data subject, e.g. a parent or an advocate.
    representative: text("representative").notNull().default(""),
    // What shows they may act for the data subject (s.27, reg. 13(3)).
    representativeAuthority: text("representative_authority").notNull().default(""),
    channel: text("channel").notNull().default(""),
    details: text("details").notNull(),
    identityCheck: text("identity_check").notNull().default(""),
    // Null while the request is open; set together with respondedOn.
    outcome: requestOutcomeEnum("outcome"),
    respondedOn: date("responded_on", { mode: "string" }),
    // What was done, or the reasons for declining.
    response: text("response").notNull().default(""),
    // For an automated decision: who reconsidered it, and what they took into account.
    reviewedBy: text("reviewed_by").notNull().default(""),
    reviewConsidered: text("review_considered").notNull().default(""),
    // For a correction, erasure or restriction: whether those the data was shared
    // with were told. Null until answered, and for every other kind.
    thirdParties: thirdPartyAnswerEnum("third_parties"),
    thirdPartiesToldOn: date("third_parties_told_on", { mode: "string" }),
    // Who they are and how they were told, or why some couldn't be.
    thirdPartiesNotes: text("third_parties_notes").notNull().default(""),
    // For a response that restricted the data: when it was lifted, and when the
    // person was told it would be, which has to come first (s.34(2)(b)).
    liftToldOn: date("lift_told_on", { mode: "string" }),
    liftedOn: date("lifted_on", { mode: "string" }),
    // Why it was lifted, and how the person was told.
    liftNotes: text("lift_notes").notNull().default(""),
    loggedBy: uuid("logged_by").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("subject_requests_org_idx").on(t.orgId, t.receivedOn)],
);

/** One row per deadline alert email, so each kind goes out once per request. */
export const subjectRequestAlertLog = pgTable(
  "subject_request_alert_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => subjectRequests.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    recipients: text("recipients").array().notNull(),
    // A run claims the email before sending it, and marks it sent once the mail
    // server has taken it, with the recipients it accepted. No sent_at means
    // it's being sent, or the run died first (see alert-delivery.ts). Claims
    // set sent_at to null explicitly: its default marks a row sent, as the
    // code from before claims expects when it inserts one mid-deploy.
    claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull().defaultNow(),
    sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [uniqueIndex("subject_request_alert_log_unique_idx").on(t.requestId, t.kind)],
);

/**
 * Something the ODPC sent the organisation that it has to act on by a date: a
 * complaint someone made about it, an enforcement or penalty notice, or a
 * demand for information. `dueOn` is the date the notice gives, or, for a
 * complaint, 21 days from `receivedOn` (see lib/complaint).
 */
export const complaints = pgTable(
  "complaints",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    kind: complaintKindEnum("kind").notNull(),
    // The ODPC's own reference, from the letter.
    reference: text("reference").notNull().default(""),
    receivedOn: date("received_on", { mode: "string" }).notNull(),
    dueOn: date("due_on", { mode: "string" }).notNull(),
    // Who complained, where the ODPC says. Empty for notices that name no one.
    complainant: text("complainant").notNull().default(""),
    summary: text("summary").notNull(),
    // Who is dealing with it, such as the DPO or an advocate.
    handledBy: text("handled_by").notNull().default(""),
    // Null until the organisation has responded, complied or paid.
    respondedOn: date("responded_on", { mode: "string" }),
    response: text("response").notNull().default(""),
    // An enforcement notice only: when a review of it was asked for, and what the ODPC said.
    reviewAppliedOn: date("review_applied_on", { mode: "string" }),
    reviewOutcome: text("review_outcome").notNull().default(""),
    // Null until the ODPC decides or the matter is settled; set together with outcome.
    closedOn: date("closed_on", { mode: "string" }),
    outcome: text("outcome").notNull().default(""),
    loggedBy: uuid("logged_by").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("complaints_org_idx").on(t.orgId, t.receivedOn)],
);

/**
 * Complaints people made straight to the organisation about their personal
 * data, as the ODPC's guidance on policies asks for. The ODPC's own letters
 * are in `complaints`. The Act sets no deadline, so `replyBy` is the
 * organisation's own.
 */
export const internalComplaints = pgTable(
  "internal_complaints",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    // The RoPA activity it is about, when known.
    activityId: uuid("activity_id").references(() => processingActivities.id, { onDelete: "set null" }),
    kind: internalComplaintKindEnum("kind").notNull(),
    receivedOn: date("received_on", { mode: "string" }).notNull(),
    summary: text("summary").notNull(),
    complainant: text("complainant").notNull().default(""),
    // Made for the person the data is about, and how it was checked that they may.
    onBehalf: boolean("on_behalf").notNull().default(false),
    authorityProof: text("authority_proof").notNull().default(""),
    handledBy: text("handled_by").notNull().default(""),
    replyBy: date("reply_by", { mode: "string" }),
    actionTaken: text("action_taken").notNull().default(""),
    // Null until they have been told the outcome.
    repliedOn: date("replied_on", { mode: "string" }),
    // Told that they can complain to the Data Commissioner.
    toldOfOdpc: boolean("told_of_odpc").notNull().default(false),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("internal_complaints_org_idx").on(t.orgId, t.receivedOn), index("internal_complaints_activity_idx").on(t.activityId)],
);

/** One row per deadline alert email, so each kind goes out once per complaint. */
export const complaintAlertLog = pgTable(
  "complaint_alert_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    complaintId: uuid("complaint_id")
      .notNull()
      .references(() => complaints.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    recipients: text("recipients").array().notNull(),
    // A run claims the email before sending it, and marks it sent once the mail
    // server has taken it, with the recipients it accepted. No sent_at means
    // it's being sent, or the run died first (see alert-delivery.ts). Claims
    // set sent_at to null explicitly: its default marks a row sent, as the
    // code from before claims expects when it inserts one mid-deploy.
    claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull().defaultNow(),
    sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [uniqueIndex("complaint_alert_log_unique_idx").on(t.complaintId, t.kind)],
);

/**
 * A change to the particulars an organisation registered with the ODPC: its
 * name or contact details, or the description of its processing (purposes,
 * data subjects, personal data, recipients, transfers abroad, security
 * measures). Regulation 15 of the Data Protection (Registration of Data
 * Controllers and Data Processors) Regulations, 2021 gives 14 days from
 * `changedOn` to notify the Data Commissioner in writing (see lib/particulars).
 */
export const particularChanges = pgTable(
  "particular_changes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    // The registration it changes. Null for a change to both, such as the organisation's name.
    role: registrationRoleEnum("role"),
    changedOn: date("changed_on", { mode: "string" }).notNull(),
    description: text("description").notNull(),
    // Null until the ODPC has been told.
    notifiedOn: date("notified_on", { mode: "string" }),
    // How it was sent, and any reference the ODPC gave.
    notifiedHow: text("notified_how").notNull().default(""),
    notes: text("notes").notNull().default(""),
    loggedBy: uuid("logged_by").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("particular_changes_org_idx").on(t.orgId, t.changedOn)],
);

/** One row per deadline alert email, so each kind goes out once per change. */
export const particularChangeAlertLog = pgTable(
  "particular_change_alert_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    changeId: uuid("change_id")
      .notNull()
      .references(() => particularChanges.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    recipients: text("recipients").array().notNull(),
    // A run claims the email before sending it, and marks it sent once the mail
    // server has taken it, with the recipients it accepted. No sent_at means
    // it's being sent, or the run died first (see alert-delivery.ts). Claims
    // set sent_at to null explicitly: its default marks a row sent, as the
    // code from before claims expects when it inserts one mid-deploy.
    claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull().defaultNow(),
    sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [uniqueIndex("particular_change_alert_log_unique_idx").on(t.changeId, t.kind)],
);

/**
 * One row per review an organisation has been emailed about. Each summary email
 * claims a row for every review it's the first to mention, so each is announced
 * once per cause: its review date or, for a DPIA, the new risks it hasn't
 * covered. The item is one of several kinds of record, so it has no foreign key.
 */
export const reviewReminderLog = pgTable(
  "review_reminder_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    itemId: uuid("item_id").notNull(),
    cause: text("cause").notNull(),
    recipients: text("recipients").array().notNull(),
    // Claimed before sending and marked sent after (see alert-delivery.ts). No sent_at means it's being sent, or the run died first.
    claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("review_reminder_log_unique_idx").on(t.itemId, t.cause),
    index("review_reminder_log_org_idx").on(t.orgId, t.sentAt),
  ],
);

/** eTIMS invoice numbers. KRA expects each branch's to run 1, 2, 3, ... */
export const etimsInvoiceSeq = pgSequence("etims_invoice_seq");

/**
 * Money Paystack has refunded on a payment. Refunds are made in the Paystack
 * dashboard; each one is recorded from Paystack's refund.processed webhook,
 * or by `npm run refunds`, looked up by its transaction.
 */
export const refunds = pgTable(
  "refunds",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id, { onDelete: "cascade" }),
    // Paystack's refund ID, so each refund is recorded once.
    paystackId: text("paystack_id").notNull(),
    // In subunits (cents).
    amount: integer("amount").notNull(),
    currency: text("currency").notNull(),
    refundedAt: timestamp("refunded_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("refunds_paystack_idx").on(t.paystackId), index("refunds_payment_idx").on(t.paymentId)],
);

/**
 * A credited payment's sale, or a refund's credit note, as sent to KRA eTIMS
 * for signing. A sale is created with its invoice number when the payment is
 * credited (if eTIMS is set up), and a credit note when a refund of an
 * invoiced payment is recorded. Each is sent until KRA signs it, with the
 * same invoice number every attempt; a credit note waits for its sale.
 */
export const etimsInvoices = pgTable(
  "etims_invoices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id, { onDelete: "cascade" }),
    invcNo: integer("invc_no")
      .notNull()
      .default(sql`nextval('etims_invoice_seq')`),
    // Set on a credit note: the refund it's for. The sale is the payment's invoice without one.
    refundId: uuid("refund_id").references(() => refunds.id, { onDelete: "cascade" }),
    status: etimsInvoiceStatusEnum("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    // When to send it next; moved on while an attempt is under way, so two can't send at once.
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
    lastError: text("last_error"),
    // KRA's signature, once signed. The PIN, branch and control unit are those it was sent from.
    tin: text("tin"),
    bhfId: text("bhf_id"),
    sdcId: text("sdc_id"),
    rcptNo: integer("rcpt_no"),
    totRcptNo: integer("tot_rcpt_no"),
    intrlData: text("intrl_data"),
    rcptSign: text("rcpt_sign"),
    sdcDateTime: timestamp("sdc_date_time", { withTimezone: true }),
    signedAt: timestamp("signed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("etims_invoices_payment_idx").on(t.paymentId).where(sql`${t.refundId} is null`),
    uniqueIndex("etims_invoices_refund_idx").on(t.refundId),
    uniqueIndex("etims_invoices_invc_no_idx").on(t.invcNo),
    index("etims_invoices_due_idx").on(t.nextAttemptAt).where(sql`${t.status} = 'pending'`),
  ],
);

/**
 * The outside organisations that handle personal data on this one's behalf: a
 * payroll bureau, a school management system, a cloud host. Section 42(2) of
 * the Act asks a controller to pick processors that give sufficient guarantees
 * about security, and to bind each one by a written contract.
 */
export const processors = pgTable(
  "processors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    // What they do for the organisation.
    service: text("service").notNull(),
    contact: text("contact").notNull().default(""),
    // Where they hold or reach the data.
    location: text("location").notNull().default(""),
    outsideKenya: boolean("outside_kenya").notNull().default(false),
    // How the organisation satisfied itself that they keep the data secure.
    guarantees: text("guarantees").notNull().default(""),
    // Null until a written contract is signed.
    contractSignedOn: date("contract_signed_on", { mode: "string" }),
    contractRef: text("contract_ref").notNull().default(""),
    contractReviewOn: date("contract_review_on", { mode: "string" }),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("processors_org_idx").on(t.orgId)],
);

/** The RoPA activities whose data a processor handles. */
export const processorActivities = pgTable(
  "processor_activities",
  {
    processorId: uuid("processor_id")
      .notNull()
      .references(() => processors.id, { onDelete: "cascade" }),
    activityId: uuid("activity_id")
      .notNull()
      .references(() => processingActivities.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.processorId, t.activityId] }), index("processor_activities_activity_idx").on(t.activityId)],
);

/**
 * Anyone else a processor passes the data to, such as the host its system runs
 * on. Regulation 25 of the General Regulations has the processor get the
 * controller's authorisation first, and bind each one by a contract with the
 * particulars its own contract with the controller needs.
 */
export const subProcessors = pgTable(
  "sub_processors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    processorId: uuid("processor_id")
      .notNull()
      .references(() => processors.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    // What they do for the processor.
    service: text("service").notNull(),
    location: text("location").notNull().default(""),
    outsideKenya: boolean("outside_kenya").notNull().default(false),
    // When the organisation agreed to the processor using them. Null until it has.
    authorisedOn: date("authorised_on", { mode: "string" }),
    authorisationRef: text("authorisation_ref").notNull().default(""),
    // The processor's contract with them carries the same terms as its contract with the organisation.
    sameTerms: boolean("same_terms").notNull().default(false),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("sub_processors_processor_idx").on(t.processorId)],
);

/**
 * Data protection training the organisation's staff have had: one row per
 * session held. Section 41 of the Act asks for organisational measures as well
 * as technical ones, and a dated record of who was trained in what is the
 * evidence an auditor asks for. Attendees are counted, not named; the register
 * itself stays wherever `evidence` says it is.
 */
export const trainingSessions = pgTable(
  "training_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    heldOn: date("held_on", { mode: "string" }).notNull(),
    // Who ran it: a member of staff, a law firm, the ODPC.
    provider: text("provider").notNull().default(""),
    // Who it was for, such as "All teaching staff".
    audience: text("audience").notNull(),
    // Null when nobody counted.
    attendeeCount: integer("attendee_count"),
    topics: text("topics").notNull(),
    // Where the attendance register or certificates are kept.
    evidence: text("evidence").notNull().default(""),
    // Null when no refresher is planned.
    refresherOn: date("refresher_on", { mode: "string" }),
    // The earlier session this one was the refresher for. That one stops being due.
    refreshesId: uuid("refreshes_id").references((): AnyPgColumn => trainingSessions.id, { onDelete: "set null" }),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [
    index("training_sessions_org_idx").on(t.orgId),
    index("training_sessions_refreshes_idx").on(t.refreshesId),
    check("training_sessions_attendee_count_positive", sql`${t.attendeeCount} > 0`),
  ],
);

/** What part of the organisation's records an activity log entry is about. */
/**
 * How the organisation asks for consent, one row per thing people are asked to
 * agree to. Section 32 of the Act puts the burden of proving consent on the
 * controller, so each row says what was asked, how, where the proof is kept
 * and how someone withdraws. It describes the mechanism; the signed forms and
 * opt-in logs themselves stay wherever `evidence` says they are.
 */
export const consentRecords = pgTable(
  "consent_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    // The RoPA activity that relies on it. Null once that activity is deleted.
    activityId: uuid("activity_id").references(() => processingActivities.id, { onDelete: "set null" }),
    // What people are asked to agree to, such as "Marketing SMS to customers".
    name: text("name").notNull(),
    // The words put to them.
    wording: text("wording").notNull().default(""),
    method: consentMethodEnum("method").notNull(),
    // Where and when it is asked: "On the admission form, at enrolment".
    collection: text("collection").notNull().default(""),
    // Where the signed forms, opt-in logs or recordings are kept.
    evidence: text("evidence").notNull().default(""),
    // How someone withdraws, and what happens when they do.
    withdrawal: text("withdrawal").notNull().default(""),
    // Given by a parent or guardian for a child (s.33).
    parental: boolean("parental").notNull().default(false),
    // How the organisation checks the person agreeing is the parent or guardian.
    guardianCheck: text("guardian_check").notNull().default(""),
    // Whether a service is refused to people who don't agree (s.32(4)).
    conditional: boolean("conditional").notNull().default(false),
    // When this wording came into use. Null when not recorded.
    inUseFrom: date("in_use_from", { mode: "string" }),
    reviewOn: date("review_on", { mode: "string" }),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("consent_records_org_idx").on(t.orgId), index("consent_records_activity_idx").on(t.activityId)],
);

/**
 * Personal data the organisation has got rid of, one row per disposal. Section
 * 39 of the Act says data is kept no longer than its purpose needs, and the
 * RoPA says how long that is; this is the evidence it was acted on. A row
 * describes the records that went and never holds them.
 */
export const disposals = pgTable(
  "disposals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    // The RoPA activity the data belonged to. Null when none was chosen, or once that activity is deleted.
    activityId: uuid("activity_id").references(() => processingActivities.id, { onDelete: "set null" }),
    // The records that went, such as "Admission files of pupils who left before 2019".
    description: text("description").notNull(),
    disposedOn: date("disposed_on", { mode: "string" }).notNull(),
    // "none", here and for the reason, is a check that found nothing to dispose of.
    method: disposalMethodEnum("method").notNull(),
    reason: disposalReasonEnum("reason").notNull(),
    // Roughly how many records. Null when nobody counted.
    recordCount: integer("record_count"),
    authorisedBy: text("authorised_by").notNull().default(""),
    // A member of staff, or a supplier such as a shredding company.
    carriedOutBy: text("carried_out_by").notNull().default(""),
    // Where the destruction certificate, deletion log or signed note is kept.
    evidence: text("evidence").notNull().default(""),
    // When this activity's data should next be gone through. Null when no next round is planned.
    nextOn: date("next_on", { mode: "string" }),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [
    index("disposals_org_idx").on(t.orgId),
    index("disposals_activity_idx").on(t.activityId),
    check("disposals_record_count_positive", sql`${t.recordCount} > 0`),
  ],
);

/**
 * The organisation's written policies and procedures for data protection, one
 * row per document (s.41 of the Act and reg. 23 of the General Regulations). A
 * row says what the document is, who approved it and when it is next reviewed;
 * the document itself stays where `location` says it is.
 */
export const policies = pgTable(
  "policies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    kind: policyKindEnum("kind").notNull(),
    version: text("version").notNull().default(""),
    // Who keeps it up to date, such as the data protection officer.
    owner: text("owner").notNull().default(""),
    approvedBy: text("approved_by").notNull().default(""),
    // Null while it is still a draft.
    approvedOn: date("approved_on", { mode: "string" }),
    reviewOn: date("review_on", { mode: "string" }),
    // Where the document is kept, such as a shared drive, the staff handbook or the website.
    location: text("location").notNull().default(""),
    // How staff were told about it.
    communicated: text("communicated").notNull().default(""),
    // When the current version was published, and where (reg. 23(1)).
    publishedOn: date("published_on", { mode: "string" }),
    publishedAt: text("published_at").notNull().default(""),
    // What a data protection policy covers, as keys of POLICY_TOPICS. Empty for any other document.
    topics: text("topics").array().notNull().default(sql`'{}'::text[]`),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("policies_org_idx").on(t.orgId)],
);

/**
 * Legitimate interest assessments, one row per activity the organisation
 * carries on without consent because its own interest justifies it
 * (s.30(1)(b)(vii) of the Act). A row answers the three questions (the
 * interest, whether the processing is necessary for it, and how it weighs
 * against the people concerned) and records the decision.
 */
export const interestAssessments = pgTable(
  "interest_assessments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    // The RoPA activity it is for. Null once that activity is deleted.
    activityId: uuid("activity_id").references(() => processingActivities.id, { onDelete: "set null" }),
    // What is being assessed, such as "CCTV at the gate and in corridors".
    name: text("name").notNull(),
    // What the interest is and whose.
    interest: text("interest").notNull().default(""),
    // Why the processing is needed for it, and what else was considered.
    necessity: text("necessity").notNull().default(""),
    // What it means for the people concerned: what they would expect, and the harm it could do.
    impact: text("impact").notNull().default(""),
    // What limits that impact.
    safeguards: text("safeguards").notNull().default(""),
    // How someone objects (s.36), and what happens when they do.
    objection: text("objection").notNull().default(""),
    outcome: liaOutcomeEnum("outcome").notNull().default("pending"),
    decidedBy: text("decided_by").notNull().default(""),
    // Null until a decision is recorded.
    decidedOn: date("decided_on", { mode: "string" }),
    reviewOn: date("review_on", { mode: "string" }),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("interest_assessments_org_idx").on(t.orgId), index("interest_assessments_activity_idx").on(t.activityId)],
);

/**
 * Transfers of personal data out of Kenya, one row per recipient abroad for a
 * RoPA activity. A row records where the data goes and what makes sending it
 * lawful under ss.48 and 49 of the Act: the safeguards, the necessity or the
 * consent the transfer relies on, and where the proof is kept.
 */
export const transfers = pgTable(
  "transfers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    // The RoPA activity it is part of. Null once that activity is deleted.
    activityId: uuid("activity_id").references(() => processingActivities.id, { onDelete: "set null" }),
    // Who receives the data, such as "Mailchimp (Intuit)" or "Head office, Johannesburg".
    recipient: text("recipient").notNull(),
    countries: text("countries").notNull().default(""),
    // What personal data is sent.
    dataSent: text("data_sent").notNull().default(""),
    basis: transferBasisEnum("basis").notNull().default("pending"),
    // What the basis rests on: the law, the clauses, the reason it is necessary or how consent is asked.
    basisDetail: text("basis_detail").notNull().default(""),
    // How people consent to sensitive personal data leaving Kenya (s.49).
    subjectConsent: text("subject_consent").notNull().default(""),
    // Where the proof is kept, such as the signed agreement.
    evidence: text("evidence").notNull().default(""),
    // The condition on passing the data to yet another country, and where it's agreed (reg. 47).
    onwardTerms: text("onward_terms").notNull().default(""),
    // The transfer impact assessment the ODPC's guidance suggests: when it was done and what it found.
    impactAssessedOn: date("impact_assessed_on", { mode: "string" }),
    impactFindings: text("impact_findings").notNull().default(""),
    // The recipient hosts the data as a cloud service, and what was checked about it.
    cloudProvider: boolean("cloud_provider").notNull().default(false),
    cloudChecks: text("cloud_checks").notNull().default(""),
    startedOn: date("started_on", { mode: "string" }),
    reviewOn: date("review_on", { mode: "string" }),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("transfers_org_idx").on(t.orgId), index("transfers_activity_idx").on(t.activityId)],
);

/**
 * Personal data shared with other organisations that decide for themselves
 * what to do with it (reg. 21 of the General Regulations), one row per
 * organisation for a RoPA activity. Those that only handle data on the
 * organisation's behalf are in processors. A row records what is shared and
 * why, how long it is kept and how it is protected, and the written request
 * or signed agreement behind it.
 */
export const sharingRecords = pgTable(
  "sharing_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    // The RoPA activity the data belongs to. Null once that activity is deleted.
    activityId: uuid("activity_id").references(() => processingActivities.id, { onDelete: "set null" }),
    // The other organisation, whichever way the data goes.
    recipient: text("recipient").notNull(),
    direction: sharingDirectionEnum("direction").notNull().default("give"),
    frequency: sharingFrequencyEnum("frequency").notNull().default("routine"),
    outsideKenya: boolean("outside_kenya").notNull().default(false),
    dataShared: text("data_shared").notNull().default(""),
    purpose: text("purpose").notNull().default(""),
    retention: text("retention").notNull().default(""),
    safeguards: text("safeguards").notNull().default(""),
    // The law that requires the sharing, such as the Income Tax Act. Blank when none does.
    legalDuty: text("legal_duty").notNull().default(""),
    requestedOn: date("requested_on", { mode: "string" }),
    // Where the written request is kept.
    requestRef: text("request_ref").notNull().default(""),
    agreementSignedOn: date("agreement_signed_on", { mode: "string" }),
    // Where the signed agreement is kept.
    agreementRef: text("agreement_ref").notNull().default(""),
    startedOn: date("started_on", { mode: "string" }),
    reviewOn: date("review_on", { mode: "string" }),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("sharing_records_org_idx").on(t.orgId), index("sharing_records_activity_idx").on(t.activityId)],
);

export const activityAreaEnum = pgEnum("activity_area", [
  "registration",
  "particulars",
  "ropa",
  "dpia",
  "breach",
  "request",
  "complaint",
  "processor",
  "training",
  "consent",
  "disposal",
  "policy",
  "lia",
  "transfer",
  "sharing",
  "internal_complaint",
  "team",
  "organization",
  "billing",
]);

/**
 * Who changed what, and when: one row per change someone made to the
 * organisation's records, team or settings, written in the same transaction
 * as the change. Nothing in the app edits or deletes a row, except deleting
 * the organisation. The actor's name is copied in, so the entry still reads
 * the same after they leave. The subject has no foreign key, so entries
 * outlive the record they describe, including the one saying it was deleted.
 */
export const activityLog = pgTable(
  "activity_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorName: text("actor_name").notNull(),
    area: activityAreaEnum("area").notNull(),
    subjectId: uuid("subject_id"),
    // Follows the actor's name: "edited the controller registration (expiry date)".
    summary: text("summary").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("activity_log_org_idx").on(t.orgId, t.createdAt),
    index("activity_log_subject_idx").on(t.subjectId, t.createdAt),
  ],
);

export const organizationsRelations = relations(organizations, ({ many }) => ({
  memberships: many(memberships),
  registrations: many(registrations),
  particularChanges: many(particularChanges),
  activities: many(processingActivities),
  breaches: many(breaches),
  dpias: many(dpias),
  subjectRequests: many(subjectRequests),
  complaints: many(complaints),
  internalComplaints: many(internalComplaints),
  processors: many(processors),
  trainingSessions: many(trainingSessions),
  consentRecords: many(consentRecords),
  disposals: many(disposals),
  policies: many(policies),
  interestAssessments: many(interestAssessments),
  transfers: many(transfers),
  sharingRecords: many(sharingRecords),
}));

export const membershipsRelations = relations(memberships, ({ one }) => ({
  user: one(users, { fields: [memberships.userId], references: [users.id] }),
  org: one(organizations, { fields: [memberships.orgId], references: [organizations.id] }),
}));

export const registrationsRelations = relations(registrations, ({ one, many }) => ({
  org: one(organizations, { fields: [registrations.orgId], references: [organizations.id] }),
  reminders: many(reminderLog),
}));

export const reminderLogRelations = relations(reminderLog, ({ one }) => ({
  registration: one(registrations, {
    fields: [reminderLog.registrationId],
    references: [registrations.id],
  }),
}));

export type User = typeof users.$inferSelect;
export type Organization = typeof organizations.$inferSelect;
export type SavedCard = typeof savedCards.$inferSelect;
export type MemberRole = (typeof memberRoleEnum.enumValues)[number];
export type Registration = typeof registrations.$inferSelect;
export type ParticularChange = typeof particularChanges.$inferSelect;
export type ProcessingActivity = typeof processingActivities.$inferSelect;
export type Breach = typeof breaches.$inferSelect;
export type Dpia = typeof dpias.$inferSelect;
export type DpiaRisk = typeof dpiaRisks.$inferSelect;
export type SubjectRequest = typeof subjectRequests.$inferSelect;
export type Complaint = typeof complaints.$inferSelect;
export type InternalComplaint = typeof internalComplaints.$inferSelect;
export type Processor = typeof processors.$inferSelect;
export type SubProcessor = typeof subProcessors.$inferSelect;
export type TrainingSession = typeof trainingSessions.$inferSelect;
export type ConsentRecord = typeof consentRecords.$inferSelect;
export type Disposal = typeof disposals.$inferSelect;
export type Policy = typeof policies.$inferSelect;
export type InterestAssessment = typeof interestAssessments.$inferSelect;
export type Transfer = typeof transfers.$inferSelect;
export type SharingRecord = typeof sharingRecords.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type ServiceOrder = typeof serviceOrders.$inferSelect;
export type EtimsInvoice = typeof etimsInvoices.$inferSelect;
export type Refund = typeof refunds.$inferSelect;
export type ActivityArea = (typeof activityAreaEnum.enumValues)[number];
