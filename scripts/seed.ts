// Demo data: npm run db:seed  →  sign in as demo@kinga.test / demo-password-1
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  breachActivities,
  breaches,
  complaints,
  internalComplaints,
  particularChanges,
  breachUpdates,
  consentRecords,
  disposals,
  interestAssessments,
  sharingRecords,
  transfers,
  policies,
  dpiaRisks,
  dpias,
  invitations,
  memberships,
  organizations,
  payments,
  processingActivities,
  registrations,
  serviceOrders,
  processorActivities,
  subProcessors,
  processors,
  subjectRequests,
  trainingSessions,
  users,
} from "@/db/schema";
import { addDays, addMonths, todayInKenya } from "@/lib/dates";
import { defaultReviewDate, draftDpia } from "@/lib/dpia";
import { hashPassword } from "@/lib/password";
import { addPeriod, PLAN_PRICES, toSubunits } from "@/lib/plans";
import { templatesForSector } from "@/lib/ropa";
import { SERVICES } from "@/lib/services";
import { INVITE_TTL_MS } from "@/lib/team";
import { hashToken, newToken } from "@/lib/tokens";

const EMAIL = "demo@kinga.test";
const PASSWORD = "demo-password-1";
// A colleague on the demo team, signed in with the same password.
const TEAMMATE = "otieno@kinga.test";

await db.delete(users).where(eq(sql`lower(${users.email})`, TEAMMATE));

const [existing] = await db.select().from(users).where(eq(sql`lower(${users.email})`, EMAIL));
if (existing) {
  // Deleting the user leaves the org orphaned, so remove orgs they own first.
  await db.transaction(async (tx) => {
    const owned = await tx
      .select({ orgId: memberships.orgId })
      .from(memberships)
      .where(and(eq(memberships.userId, existing.id), eq(memberships.role, "owner")));
    for (const { orgId } of owned) await tx.delete(organizations).where(eq(organizations.id, orgId));
    await tx.delete(users).where(eq(users.id, existing.id));
  });
}

const today = todayInKenya();
const [user] = await db
  .insert(users)
  .values({ email: EMAIL, name: "Wanjiru Kamau", passwordHash: await hashPassword(PASSWORD), emailVerifiedAt: new Date() })
  .returning();
const [org] = await db
  .insert(organizations)
  .values({
    name: "Sunrise Academy",
    sector: "education",
    size: "micro_small",
    kraPin: "P051234567X",
    privacyContact: "The Principal",
    privacyEmail: "privacy@sunrise.example",
    privacyPhone: "+254 700 000 000",
    address: "PO Box 1234-00100\nNairobi",
    dpoDesignated: true,
    dpoName: "Grace Wambui",
    dpoEmail: "dpo@sunrise.example",
    dpoJobTitle: "School nurse",
    dpoType: "internal",
    dpoAppointedOn: addMonths(today, -8),
    dpoNotifiedOn: addDays(addMonths(today, -8), 6),
    dpoDetailsChangedOn: addMonths(today, -8),
  })
  .returning();
await db.insert(memberships).values({ userId: user.id, orgId: org.id, role: "owner" });

// A member who works on the records, and a pending invitation for the bursar.
const [teammate] = await db
  .insert(users)
  .values({ email: TEAMMATE, name: "Brian Otieno", passwordHash: await hashPassword(PASSWORD), emailVerifiedAt: new Date() })
  .returning();
await db.insert(memberships).values({ userId: teammate.id, orgId: org.id, role: "member" });
await db.insert(invitations).values({
  tokenHash: hashToken(newToken()),
  orgId: org.id,
  email: "bursar@sunrise.example",
  role: "admin",
  invitedBy: user.id,
  expiresAt: new Date(Date.now() + INVITE_TTL_MS),
});

// The trial ended a month ago and they paid for a year (by M-Pesa).
const trialEndsAt = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
const paidUntil = addPeriod(trialEndsAt, "year");
await db.update(organizations).set({ trialEndsAt, paidUntil }).where(eq(organizations.id, org.id));
await db.insert(payments).values({
  orgId: org.id,
  reference: `kinga-demo-${crypto.randomUUID().replaceAll("-", "")}`,
  interval: "year",
  amount: toSubunits(PLAN_PRICES.micro_small.year),
  currency: "KES",
  status: "succeeded",
  channel: "mobile_money",
  paidAt: new Date(trialEndsAt.getTime() - 2 * 24 * 60 * 60 * 1000),
  periodStart: trialEndsAt,
  periodEnd: paidUntil,
  receiptNumber: sql`nextval('receipt_number_seq')`,
  billedName: org.name,
  billedKraPin: org.kraPin,
  startedBy: user.id,
});

// An expert review of the CCTV DPIA, paid by card last week and under way.
const [reviewPayment] = await db
  .insert(payments)
  .values({
    orgId: org.id,
    reference: `kinga-demo-${crypto.randomUUID().replaceAll("-", "")}`,
    kind: "service",
    service: "dpia_review",
    amount: toSubunits(SERVICES.dpia_review.prices.micro_small),
    currency: "KES",
    status: "succeeded",
    channel: "card",
    paidAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    receiptNumber: sql`nextval('receipt_number_seq')`,
    billedName: org.name,
    billedKraPin: org.kraPin,
    startedBy: user.id,
  })
  .returning({ id: payments.id });
await db.insert(serviceOrders).values({
  orgId: org.id,
  paymentId: reviewPayment.id,
  status: "in_progress",
  notes: "Please review our CCTV DPIA before we install cameras in the new block.",
  requestedBy: user.id,
});

// Controller certificate expiring in 20 days; processor certificate lapsed last month.
const controllerExpiry = addDays(today, 20);
const processorExpiry = addDays(today, -17);
await db.insert(registrations).values([
  {
    orgId: org.id,
    role: "controller",
    certificateNumber: "ODPC/DC/2024/00123",
    appliedOn: addMonths(controllerExpiry, -25),
    issuedOn: addMonths(controllerExpiry, -24),
    expiresOn: controllerExpiry,
  },
  {
    orgId: org.id,
    role: "processor",
    certificateNumber: "ODPC/DP/2024/00456",
    appliedOn: addMonths(processorExpiry, -25),
    issuedOn: addMonths(processorExpiry, -24),
    expiresOn: processorExpiry,
    notes: "Needed because we run the parents' SMS service for two sister schools.",
  },
]);

// The school nurse keeps the pupils' medical forms, so the student records say a health care provider handles the
// health data (s.46). The staff records don't yet say who handles the sick notes, or how next of kin and referees are
// told the school has their details (reg. 6(3)), so they show on the dashboard and in the compliance report.
// Pupil and fee records are for basic education, so reg. 26 keeps them in Kenya. The student records say they're
// processed only in Kenya, on Elimu Systems' servers, but the SMS service linked to them below hosts in Ireland, so
// that shows as a gap; the fee records are complete.
const templates = templatesForSector("education").map((t) =>
  t.id === "student-records"
    ? {
        ...t,
        healthDataCondition: "health_care_provider" as const,
        kenyaHosting: "in_kenya" as const,
        kenyaDataCentre: "Elimu Systems' servers in a data centre in Nairobi",
      }
    : t.id === "school-fees"
      ? {
          ...t,
          kenyaHosting: "serving_copy" as const,
          kenyaDataCentre: "Elimu Systems' data centre in Nairobi keeps a live copy of the fee ledger from the accounting software.",
        }
      : t,
);
const activities = await db
  .insert(processingActivities)
  .values(templates.map(({ id, sectors: _s, ...t }) => ({ ...t, orgId: org.id, templateId: id })))
  .returning();

// A breach discovered 30 hours ago, assessed but not yet notified: 42 hours left on the clock.
const HOUR = 3_600_000;
const discoveredAt = new Date(Date.now() - 30 * HOUR);
const [breach] = await db
  .insert(breaches)
  .values({
    orgId: org.id,
    title: "Fee balance list sent to wrong WhatsApp group",
    kind: "misdirected",
    description:
      "The bursar's assistant shared a spreadsheet of Form 2 fee balances, with parents' names and phone numbers, in the school's public alumni WhatsApp group instead of the finance team group. It was up for about 40 minutes before being deleted.",
    discoveryNotes: "A parent in the alumni group called the bursar's office to say the list was there.",
    occurredAt: new Date(discoveredAt.getTime() - HOUR),
    discoveredAt,
    dataSubjects: "Parents and guardians of Form 2 students",
    approxSubjects: 142,
    dataCategories: "Names, phone numbers, fee balances",
    listedData: ["debts_credit"],
    risk: "real_risk",
    riskNotes:
      "The alumni group has about 600 members. Fee arrears are financially sensitive and phone numbers could be used for fee-payment scams targeting parents.",
    measures:
      "Message deleted for everyone. Group admins asked members to delete any downloaded copies. Staff reminded to share finance files only through the school management system.",
    subjectAdvice:
      "Ignore any message asking you to pay fees to a number other than the school's paybill. Call the bursar's office to confirm any payment request.",
    contactPerson: `${user.name}, Deputy Principal, ${EMAIL}`,
    reportedBy: user.id,
  })
  .returning();
const feeActivity = activities.find((a) => a.templateId === "school-fees");
if (feeActivity) await db.insert(breachActivities).values({ breachId: breach.id, activityId: feeActivity.id });
await db.insert(breachUpdates).values([
  { breachId: breach.id, userId: user.id, note: "Breach logged.", createdAt: discoveredAt },
  {
    breachId: breach.id,
    userId: user.id,
    note: "Risk assessed: Real risk of harm to data subjects.",
    inNotice: true,
    createdAt: new Date(discoveredAt.getTime() + 4 * HOUR),
  },
]);

// An approved DPIA for student records. CCTV is left flagged as needing one.
const studentRecords = activities.find((a) => a.templateId === "student-records");
const staffRecords = activities.find((a) => a.templateId === "hr-payroll");
if (studentRecords) {
  const draft = draftDpia(studentRecords, undefined);
  const approvedOn = addMonths(today, -2);
  const [dpia] = await db
    .insert(dpias)
    .values({
      orgId: org.id,
      activityId: studentRecords.id,
      title: draft.title,
      templateId: draft.templateId,
      description: draft.description,
      purposes: draft.purposes,
      necessity: draft.necessity,
      consultation: "Discussed with the board of management and the school management system vendor. Parents' association briefed at the AGM.",
      conclusion: "The processing can continue with the measures listed. Photo consent checks start from next term's admissions.",
      assessor: user.name,
      approvedBy: "James Otieno, Principal",
      approvedOn,
      reviewOn: defaultReviewDate(approvedOn),
      createdBy: user.id,
    })
    .returning();
  await db.insert(dpiaRisks).values(draft.risks.map((r, position) => ({ ...r, dpiaId: dpia.id, position })));
}

// An access request due in 2 days, and an erasure request answered last month that doesn't yet say whether third parties were told,
// and a correction answered by restricting the data, as it's evidence in a dispute.
await db.insert(subjectRequests).values([
  {
    orgId: org.id,
    kind: "access",
    receivedOn: addDays(today, -5),
    requesterName: "Grace Wanjiru",
    requesterContact: "0722 000 111",
    representative: "",
    channel: "Letter handed in at reception",
    details: "A parent asking for a copy of everything the school holds on her daughter (Form 3), including disciplinary records and CCTV of an incident on the bus.",
    identityCheck: "National ID checked against the admission form.",
    loggedBy: user.id,
  },
  {
    orgId: org.id,
    kind: "erasure",
    receivedOn: addDays(today, -40),
    requesterName: "Peter Kamau",
    requesterContact: "pkamau@example.com",
    channel: "Email to info@",
    details: "A former parent asking to be removed from the fees reminder SMS list now that his son has left.",
    identityCheck: "Replied from the email address on file.",
    outcome: "completed",
    respondedOn: addDays(today, -33),
    response: "Removed from the SMS list and the parent contact sheet. Fee records kept for 7 years under the tax law; told him so by email.",
    loggedBy: user.id,
  },
  {
    orgId: org.id,
    kind: "rectification",
    receivedOn: addDays(today, -25),
    requesterName: "Mercy Chebet",
    requesterContact: "0733 000 222",
    channel: "Email to the bursar",
    details: "A parent asking for a late-payment note on her fees account to be changed, as she says she paid on time.",
    identityCheck: "Replied from the email address on file.",
    outcome: "restricted",
    respondedOn: addDays(today, -15),
    response: "The note is evidence in the fees dispute now before the Small Claims Court, so it's kept as it was and marked restricted. Told her so by email.",
    thirdParties: "not_shared",
    loggedBy: user.id,
  },
]);

// A complaint the ODPC passed on 16 days ago, so 5 days are left to respond, and an information request answered in the spring.
await db.insert(complaints).values([
  {
    orgId: org.id,
    kind: "complaint",
    reference: "ODPC/CONF/1/5 VOL 1 (482)",
    receivedOn: addDays(today, -16),
    dueOn: addDays(today, 5),
    complainant: "A former parent",
    summary:
      "A former parent says the school kept sending fee reminders by SMS after her daughter left, and passed her number to a uniform supplier without asking.",
    handledBy: "The bursar, with the school's advocate",
    loggedBy: user.id,
  },
  {
    orgId: org.id,
    kind: "information",
    reference: "ODPC/INV/3 (117)",
    receivedOn: addMonths(today, -6),
    dueOn: addDays(addMonths(today, -6), 14),
    summary: "The ODPC asked for the school's CCTV policy and the retention period for recordings, after an inspection of schools in the county.",
    handledBy: "The deputy principal",
    respondedOn: addDays(addMonths(today, -6), 9),
    response: "Sent the CCTV policy, the signage photographs and the 30-day retention setting by email. Copy in the compliance folder.",
    closedOn: addMonths(today, -5),
    outcome: "The ODPC wrote back that it had no further questions.",
    loggedBy: user.id,
  },
]);

// Complaints made straight to the school: one answered last month, and one still waiting.
await db.insert(internalComplaints).values([
  {
    orgId: org.id,
    kind: "disclosure",
    receivedOn: addDays(today, -40),
    summary: "A class list with parents' phone numbers was left on the notice board by the gate.",
    complainant: "Mercy Chebet, 0733 000 222",
    handledBy: "The deputy principal",
    actionTaken: "Took the list down the same day and apologised. Only staff had been through the gate that morning. Class teachers were told not to display contact details.",
    repliedOn: addDays(today, -36),
    toldOfOdpc: true,
  },
  {
    orgId: org.id,
    kind: "images",
    receivedOn: addDays(today, -12),
    summary: "An aunt says her nephew's photo is on the school's Facebook page though the family said no.",
    complainant: "Beatrice Akinyi, by phone",
    onBehalf: true,
    handledBy: "The bursar",
    replyBy: addDays(today, 2),
  },
]);

// Changes to the registered particulars: a new transfer abroad 9 days ago, so 5 days are left to tell the ODPC, and a move notified in time last year.
await db.insert(particularChanges).values([
  {
    orgId: org.id,
    role: "controller",
    changedOn: addDays(today, -9),
    description: "Started keeping pupil and parent records on the school system's servers in Ireland, a transfer outside Kenya the registration doesn't describe.",
    loggedBy: user.id,
  },
  {
    orgId: org.id,
    role: null,
    changedOn: addMonths(today, -11),
    description: "New postal address and phone number after the move to the Lanet campus.",
    notifiedOn: addDays(addMonths(today, -11), 6),
    notifiedHow: "Letter emailed to the ODPC; acknowledged by reply.",
    loggedBy: user.id,
  },
]);

// Two processors: the school system with a contract due for review next month, and an SMS service with none.
const [schoolSystem, sms] = await db
  .insert(processors)
  .values([
    {
      orgId: org.id,
      name: "Elimu Systems Ltd",
      service: "Hosts the school management system: admissions, marks, fee balances and parent contacts.",
      contact: "support@elimu-systems.example",
      location: "Kenya",
      guarantees: "ODPC processor certificate seen. Daily encrypted backups and staff access logs, per their security statement.",
      contractSignedOn: addMonths(today, -11),
      contractRef: "Signed data processing agreement, in the bursar's contracts file",
      contractReviewOn: addMonths(today, 1),
    },
    {
      orgId: org.id,
      name: "Jumbe Bulk SMS",
      service: "Sends fee reminders and school notices to parents' phone numbers.",
      location: "Ireland (cloud hosting)",
      outsideKenya: true,
    },
  ])
  .returning({ id: processors.id });
if (studentRecords) {
  await db.insert(processorActivities).values([
    { processorId: schoolSystem.id, activityId: studentRecords.id },
    { processorId: sms.id, activityId: studentRecords.id },
  ]);
}

// The school system's backups were agreed to in the contract. The mail service turned up in a later invoice.
await db.insert(subProcessors).values([
  {
    processorId: schoolSystem.id,
    name: "Savanna Data Centre",
    service: "Runs the servers the school system and its backups are on.",
    location: "Nairobi",
    authorisedOn: addMonths(today, -11),
    authorisationRef: "Schedule 2 of the signed agreement",
    sameTerms: true,
  },
  {
    processorId: schoolSystem.id,
    name: "Barua Mail",
    service: "Emails fee statements and report cards to parents.",
    location: "Kenya",
  },
]);

// The SMS service hosts abroad. Someone has started the transfer record but not found what it relies on.
await db.insert(transfers).values({
  orgId: org.id,
  activityId: studentRecords?.id ?? null,
  recipient: "Jumbe Bulk SMS",
  countries: "Ireland",
  dataSent: "Parents' names and phone numbers, and the text of each fee reminder and school notice.",
  cloudProvider: true,
  startedOn: addMonths(today, -18),
  notes: "Asked Jumbe for their data processing agreement and where their servers are.",
});

// Players' details go to the sports association each season with nothing signed. Payroll returns go to KRA because the law says so.
await db.insert(sharingRecords).values([
  {
    orgId: org.id,
    activityId: studentRecords?.id ?? null,
    recipient: "County sports association",
    direction: "give",
    frequency: "routine",
    dataShared: "Names, dates of birth and classes of pupils entered for inter-school games.",
    purpose: "Checking that players are the right age and go to the school they play for.",
    retention: "Until the end of the season",
    startedOn: addMonths(today, -8),
    notes: "They sent a registration form but no agreement. Ask their secretary who can sign one.",
  },
  {
    orgId: org.id,
    activityId: staffRecords?.id ?? null,
    recipient: "Kenya Revenue Authority",
    direction: "give",
    frequency: "routine",
    dataShared: "Staff names, KRA PINs, pay and tax deducted.",
    purpose: "Monthly PAYE returns.",
    legalDuty: "Income Tax Act (PAYE)",
    startedOn: addMonths(today, -36),
  },
]);

// Last year's staff training, whose refresher fell due a month ago, and a recent induction for the office.
await db.insert(trainingSessions).values([
  {
    orgId: org.id,
    title: "Data protection for teaching staff",
    heldOn: addMonths(today, -13),
    provider: "Wakili Advocates LLP",
    audience: "All teaching staff",
    attendeeCount: 24,
    topics:
      "What counts as personal and sensitive data in a school. Marks, health and discipline records. Sharing with parents and guardians. WhatsApp class groups. Reporting a lost phone or register straight away.",
    evidence: "Signed attendance register in the deputy head's training file",
    refresherOn: addMonths(today, -1),
  },
  {
    orgId: org.id,
    title: "Induction for the accounts office",
    heldOn: addMonths(today, -2),
    provider: "The bursar",
    audience: "Accounts clerks and the school secretary",
    attendeeCount: 3,
    topics: "Fee records and parents' phone numbers. Who may ask for a statement. Passwords on the shared office computer. What to do when a parent asks what the school holds on them.",
    refresherOn: addMonths(today, 10),
  },
]);

// The admissions portal turns applicants away without anyone looking (s.35). The record doesn't yet say how the
// shortlisting is checked for errors and bias, or how it protects the applicants, who are children (s.33(1)(b)), so it
// shows on the dashboard and in the compliance report.
await db.insert(processingActivities).values({
  orgId: org.id,
  name: "Online admissions shortlisting",
  purpose: "Shortlist Grade 10 applicants for interview through the admissions portal.",
  lawfulBasis: "contract",
  role: "controller",
  provision: "Yes. We can't consider an application without it.",
  dataSubjects: ["Applicants", "Parents and guardians"],
  dataCategories: ["Name", "Date of birth", "Assessment number", "KJSEA results", "Previous school"],
  recipients: "Admissions portal provider",
  retentionPeriod: "Until the intake closes, plus 1 year",
  securityMeasures: "Portal accounts for the admissions office only, with two-step sign-in",
  systems: "Admissions portal",
  owner: "Admissions office",
  involvesChildren: true,
  childAgeCheck: "Applicants give their date of birth and KJSEA assessment number, which the portal checks against the results list.",
  parentalConsent:
    "A parent or guardian opens the portal account and submits the application, and the admissions office checks their ID against the applicant's birth certificate at interview.",
  automatedDecisions: true,
  automatedDecisionGround: "contract",
  automatedDecisionLogic:
    "The portal ranks applications by KJSEA results and the subjects applied for, and turns away those below the cut-off without a member of staff seeing them.",
  automatedDecisionReview:
    "The rejection email says the decision was made by the portal. Reply to it, or write to the admissions office, and the deputy principal will look at the application again within 14 days.",
  // The ranking is AI, which the ODPC counts as high risk in admissions. The provider hasn't said what it was trained on.
  usesAi: true,
  aiSystem: "The portal's ranking model, built and run by the portal's provider. It scores each application against the cut-off.",
  aiRisk: "high",
  aiNotice:
    "The admissions portal uses AI to rank applications. It looks at KJSEA results and the subjects applied for, and can rank someone too low when a result is missing or typed wrongly. You can ask for the deputy principal to look at the application again.",
  aiReviewer: "The deputy principal, when an applicant asks. The admissions office looks at a sample of 20 applications each intake.",
  aiAssessedOn: addDays(today, -60),
});

// Open day invitations are marketing (s.37): the school is selling places to parents who enquired. They agreed
// to the messages, but the record doesn't say where opt-outs are kept, so it shows on the dashboard and in the
// compliance report.
const [openDays] = await db
  .insert(processingActivities)
  .values({
    orgId: org.id,
    name: "Open day invitations",
    purpose: "Invite parents who have enquired about a place to open days and tell them when admissions open.",
    lawfulBasis: "consent",
    role: "controller",
    dataSubjects: ["Prospective parents and guardians"],
    dataCategories: ["Name", "Phone number", "Grade enquired about"],
    recipients: "Bulk SMS provider",
    retentionPeriod: "Until they opt out, or 2 years after the enquiry",
    securityMeasures: "Bulk SMS account used only by the admissions office, with its own password",
    systems: "Bulk SMS platform, enquiries spreadsheet",
    owner: "Admissions office",
    directMarketing: true,
    marketingGround: "consent",
    marketingChannels: "An SMS before each open day, and one when admissions for the next year open. No more than four a year.",
    marketingOptOut: "Every SMS ends with “Reply STOP to opt out”, free of charge, and parents can also tell the admissions office.",
  })
  .returning({ id: processingActivities.id });

// Photographs and open day invitations are what the school does on consent. One photographs consent record is
// complete, the other can't be proved yet.
const [photos] = await db
  .insert(processingActivities)
  .values({
    orgId: org.id,
    name: "Pupil photographs and videos",
    purpose: "Show school life on the website, in the termly newsletter and in the local press.",
    lawfulBasis: "consent",
    role: "controller",
    dataSubjects: ["Students", "Parents and guardians"],
    dataCategories: ["Photograph", "Video", "Name", "Class"],
    recipients: "Website visitors, newsletter readers, local newspapers",
    retentionPeriod: "Taken down when consent is withdrawn or the pupil leaves; archive copies kept 2 years",
    securityMeasures: "Originals on the school's shared drive, open to the communications teacher and the deputy principal",
    systems: "School website, shared drive",
    owner: "Communications teacher",
    involvesChildren: true,
    childAgeCheck: "The admission records hold each pupil's date of birth, so the school knows which pupils are under 18.",
    parentalConsent:
      "A parent or guardian signs the photographs consent form at admission and again each year. The office checks the signature against the admission form.",
    childSafeguards:
      "Photographs show first names only, never with a class or a home area, and never of a pupil whose parent hasn't agreed. The consent form tells parents where the photographs appear and that they can have any taken down.",
  })
  .returning({ id: processingActivities.id });
await db.insert(consentRecords).values([
  {
    orgId: org.id,
    activityId: photos.id,
    name: "Photographs on the website and in the newsletter",
    wording:
      "I agree that Sunrise Academy may use photographs and videos of my child on the school website and in the school newsletter. I can change my mind at any time by telling the school office.",
    method: "written",
    collection: "A separate tick-box and signature on the admission form, asked again at the start of each year",
    evidence: "Signed admission forms in each pupil's file; the class teacher keeps a list of pupils who must not be photographed",
    withdrawal: "Tell the school office in person, by phone or by note. The pupil goes on the no-photo list that day and their pictures come off the website within a week.",
    parental: true,
    guardianCheck: "The signature is checked against the guardian named on the admission record",
    inUseFrom: addMonths(today, -9),
    reviewOn: addMonths(today, 3),
  },
  {
    orgId: org.id,
    activityId: openDays.id,
    name: "Open day invitations by SMS",
    wording: "Send me SMS invitations to Sunrise Academy open days and tell me when admissions open. I can reply STOP at any time.",
    method: "written",
    collection: "An unticked box on the enquiry form, separate from the enquiry itself",
    evidence: "The enquiry forms, filed by term in the admissions office",
    withdrawal: "Reply STOP to any message, or tell the admissions office.",
    parental: false,
    inUseFrom: addMonths(today, -6),
    reviewOn: addMonths(today, 6),
  },
  {
    orgId: org.id,
    activityId: photos.id,
    name: "Photographs given to newspapers",
    wording: "",
    method: "verbal",
    collection: "The class teacher phones the parent before a press visit",
    parental: true,
  },
]);

// CCTV and the visitor log rely on legitimate interests. The cameras have been assessed; the visitor log hasn't.
await db.insert(interestAssessments).values({
  orgId: org.id,
  activityId: activities.find((a) => a.templateId === "cctv")?.id ?? null,
  name: "CCTV at the gate and in the corridors",
  interest:
    "The school's interest in keeping pupils, staff and property safe, and in having evidence when something goes wrong. Parents and the police share that interest.",
  necessity:
    "Two break-ins and a bullying incident could not be investigated because nobody saw them. Better lighting and a second guard at the gate were tried first; they deter, but leave no record. The cameras cover the gate, the corridors and the car park only.",
  impact:
    "Pupils, staff and visitors are filmed going about the school day. Signs at the gate say so, and cameras at a school entrance are expected. There are none in classrooms, the staff room, toilets or changing rooms, and no sound is recorded.",
  safeguards:
    "Footage is overwritten after 30 days unless an incident is being investigated. Only the principal and the bursar can view it, and each viewing is logged. Footage of a pupil goes to nobody but the police or that pupil's parent.",
  objection:
    "Write to the principal. The objection is answered within 14 days; a camera is moved or footage deleted early unless it is needed to investigate an incident.",
  outcome: "justified",
  decidedBy: "The Principal, with the board's chair",
  decidedOn: addMonths(today, -7),
  reviewOn: addMonths(today, 5),
});

// Two disposals: last year's clear-out of old pupil files, whose next round is now due, and a wipe of CCTV footage
// that set no next date, so its 30-day retention period puts the next wipe 10 days overdue. Then a check of the staff
// files that found nothing old enough to go.
await db.insert(disposals).values([
  {
    orgId: org.id,
    activityId: activities.find((a) => a.templateId === "student-records")?.id ?? null,
    description: "Admission files of pupils who left more than 7 years ago",
    disposedOn: addMonths(today, -13),
    method: "shredded",
    reason: "retention",
    recordCount: 180,
    authorisedBy: "The head teacher",
    carriedOutBy: "The bursar, with a shredding company",
    evidence: "Destruction certificate in the compliance file",
    nextOn: addMonths(today, -1),
  },
  {
    orgId: org.id,
    activityId: activities.find((a) => a.templateId === "cctv")?.id ?? null,
    description: "CCTV footage older than 30 days",
    disposedOn: addDays(today, -40),
    method: "deleted",
    reason: "retention",
    carriedOutBy: "The security supervisor",
  },
  {
    orgId: org.id,
    activityId: staffRecords?.id ?? null,
    description: "Files of staff who have left, checked against the retention period",
    disposedOn: addMonths(today, -2),
    method: "none",
    reason: "none",
    authorisedBy: "The head teacher",
    carriedOutBy: "The bursar",
    evidence: "Signed checklist in the compliance file",
    nextOn: addMonths(today, 10),
  },
]);

// Three policies: one in place, one whose review fell due last month, and a breach plan still in draft.
await db.insert(policies).values([
  {
    orgId: org.id,
    title: "Data Protection Policy",
    kind: "data_protection",
    version: "2.0",
    owner: "The deputy principal",
    approvedBy: "The board of management",
    approvedOn: addMonths(today, -5),
    reviewOn: addMonths(today, 7),
    location: "Shared drive, Policies folder; a printed copy in the staff room",
    communicated: "Covered at the term 1 staff meeting, and signed for by each member of staff",
    publishedOn: addMonths(today, -5),
    publishedAt: "The school website, under About us",
    topics: ["principles", "lawful_basis", "data_held", "roles", "rights", "security", "breaches", "retention", "children", "training"],
  },
  {
    orgId: org.id,
    title: "Records Retention Schedule",
    kind: "retention",
    version: "1.0",
    owner: "The bursar",
    approvedBy: "The head teacher",
    approvedOn: addMonths(today, -13),
    reviewOn: addMonths(today, -1),
    location: "Shared drive, Policies folder",
  },
  {
    orgId: org.id,
    title: "Data Breach Response Plan",
    kind: "breach",
    owner: "The deputy principal",
  },
]);

console.log(
  `Seeded "${org.name}" with ${templates.length + 3} RoPA entries, one DPIA, one open breach, three data subject requests, two ODPC letters, two internal complaints, two changes of registered particulars, two processors, two records of data sharing, two training sessions, three consent records, one legitimate interest assessment, one transfer outside Kenya, two disposals, one retention check and three policies.`,
);
console.log(`Sign in as ${EMAIL} / ${PASSWORD}`);
process.exit(0);
