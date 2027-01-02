import { aiUseNotice } from "./ai-use";
import { automatedDecisionNotice } from "./automated-decision";
import { needsParentalConsent } from "./children-data";
import { asksForConsent } from "./consent";
import { formatDate } from "./dates";
import { directMarketingNotice } from "./direct-marketing";
import type { LawfulBasis } from "./dpa";
import { publishedDpo, type DpoLike } from "./dpo";
import { indirectCollectionNotice } from "./indirect-collection";
import type { ActivityInput } from "./ropa";
import { REQUEST_KINDS } from "./subject-request";

/**
 * A privacy notice for the people whose data an organisation processes, built
 * from its RoPA. Section 29 of the Act says what they must be told before data
 * is collected: their rights, why the data is collected, who receives it, the
 * controller's contacts, how it is protected, whether giving it is voluntary
 * or mandatory, and transfers outside Kenya.
 *
 * It covers the activities the organisation has said it controls. What it
 * processes on another organisation's instructions is for that organisation to
 * explain, and an activity whose role nobody has confirmed waits until someone does.
 */

export interface NoticeOrg extends DpoLike {
  name: string;
  privacyContact: string | null;
  privacyEmail: string | null;
  privacyPhone: string | null;
  address: string | null;
}

export interface NoticeRegistration {
  role: string;
  certificateNumber: string | null;
  expiresOn: string | null;
}

/**
 * A RoPA activity, with the names of the processors that handle its data, the
 * consent records behind it, its legitimate interest assessments and its
 * transfers outside Kenya, when the caller knows them.
 */
export type NoticeActivity = ActivityInput & {
  processors?: string[];
  consents?: { withdrawal: string }[];
  assessments?: { outcome: string; objection: string }[];
  transfers?: { basis: string }[];
};

export type NoticeBlock =
  | { kind: "p"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "facts"; items: { label: string; value: string }[] }
  | { kind: "h3"; text: string };

export interface NoticeSection {
  heading: string;
  blocks: NoticeBlock[];
}

export interface PrivacyNotice {
  title: string;
  audience: string | null;
  updatedOn: string;
  sections: NoticeSection[];
  /** How many activities the notice describes. */
  covered: number;
  /** What the organisation should add or confirm before publishing. Not part of the notice. */
  checks: string[];
}

/** How each lawful basis reads to the person. */
const BASIS_TEXT: Record<LawfulBasis, string> = {
  consent: "Your consent.",
  contract: "We need it to enter into or carry out a contract with you.",
  legal_obligation: "The law requires us to.",
  vital_interests: "To protect your life or health, or someone else's.",
  public_interest: "To carry out a task in the public interest.",
  official_authority: "To exercise official authority given to us by law.",
  legitimate_interests: "Our legitimate interests, which we weigh against your rights and interests. You can object.",
  research: "Historical, statistical, journalistic, literary, artistic or scientific research.",
};

/**
 * Whether the person has to give the data. Consent settles it. No other basis
 * does: a contract or a law may need some of what an activity collects and not
 * the rest, so the organisation has to say.
 */
const CONSENT_PROVISION = "No. It's your choice, and you can withdraw your consent at any time. Withdrawing doesn't affect what we did before.";

const provisionOf = (a: Pick<ActivityInput, "provision" | "lawfulBasis">) => a.provision || (a.lawfulBasis === "consent" ? CONSENT_PROVISION : null);

export const ODPC_WEBSITE = "https://www.odpc.go.ke";

const sameAudience = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Distinct values, ignoring case and surrounding space, in first-seen order and spelling. */
function unique(values: string[]): string[] {
  const seen = new Map<string, string>();
  for (const v of values) {
    const key = v.trim().toLowerCase();
    if (key && !seen.has(key)) seen.set(key, v.trim());
  }
  return [...seen.values()];
}

/** The categories of data subject across the RoPA, one per spelling-insensitive name, sorted. */
export function noticeAudiences(activities: Pick<ActivityInput, "dataSubjects">[]): string[] {
  return unique(activities.flatMap((a) => a.dataSubjects)).sort((a, b) => a.localeCompare(b));
}

/** The activities the organisation controls, which are the ones its notice describes. */
export function controlled<T extends Pick<ActivityInput, "role">>(activities: T[]): T[] {
  return activities.filter((a) => a.role === "controller");
}

/** The activities a notice for `audience` covers: all of them when it's null. */
export function activitiesFor<T extends Pick<ActivityInput, "dataSubjects">>(activities: T[], audience: string | null): T[] {
  if (audience === null) return activities;
  return activities.filter((a) => a.dataSubjects.some((s) => sameAudience(s, audience)));
}

const names = (activities: Pick<ActivityInput, "name">[]) => activities.map((a) => a.name).join(", ");

/** Joins list items as one sentence: "a;", "b; and", "c." */
function asSentence(items: string[]): string[] {
  return items.map((item, i) => item + (i === items.length - 1 ? "." : i === items.length - 2 ? "; and" : ";"));
}

export function buildPrivacyNotice(input: {
  org: NoticeOrg;
  activities: NoticeActivity[];
  registrations: NoticeRegistration[];
  audience: string | null;
  today: string;
}): PrivacyNotice {
  const { org, registrations, audience, today } = input;
  const inScope = activitiesFor(input.activities, audience);
  const activities = controlled(inScope);
  const checks: string[] = [];
  const sections: NoticeSection[] = [];

  const unconfirmed = inScope.filter((a) => a.role === null);
  if (unconfirmed.length > 0) {
    checks.push(`Left out until you say whether you're the controller or a processor (Your role): ${names(unconfirmed)}.`);
  }
  const asProcessor = inScope.filter((a) => a.role === "processor");
  if (asProcessor.length > 0) {
    checks.push(`Left out, because you process them for another organisation and its notice should cover them: ${names(asProcessor)}.`);
  }

  // Who we are
  const controller = registrations.find(
    (r) => r.role === "controller" && r.certificateNumber && r.expiresOn && r.expiresOn >= today,
  );
  const who: NoticeBlock[] = [
    {
      kind: "p",
      text: `${org.name} decides why and how the personal data described in this notice is used, which makes us its data controller under the Data Protection Act, 2019.${
        controller ? ` We are registered with the Office of the Data Protection Commissioner (certificate ${controller.certificateNumber}).` : ""
      }`,
    },
  ];
  const contacts = [
    org.privacyContact && { label: "Contact", value: org.privacyContact },
    org.privacyEmail && { label: "Email", value: org.privacyEmail },
    org.privacyPhone && { label: "Phone", value: org.privacyPhone },
    org.address && { label: "Address", value: org.address },
  ].filter((c): c is { label: string; value: string } => Boolean(c));
  if (contacts.length > 0) {
    who.push({ kind: "p", text: "For anything about your personal data, contact us:" }, { kind: "facts", items: contacts });
  }
  if (!org.privacyEmail && !org.privacyPhone) checks.push("Add an email address or phone number people can contact about their data (Settings).");
  if (!org.address) checks.push("Add your physical or postal address (Settings).");
  // s.24(6): a data protection officer's contact details are published.
  const dpo = publishedDpo(org);
  if (dpo) who.push({ kind: "p", text: "You can also contact our data protection officer:" }, { kind: "facts", items: dpo });
  else if (org.dpoDesignated) checks.push("Add an email address or phone number for your data protection officer, so the notice can publish it (Settings).");
  sections.push({ heading: "Who we are", blocks: who });

  // What we collect and why
  const what: NoticeBlock[] = [];
  for (const a of activities) {
    const facts: { label: string; value: string }[] = [
      { label: "Why", value: a.purpose },
      { label: "What", value: a.dataCategories.join(", ") },
    ];
    if (a.sensitiveCategories.length > 0) facts.push({ label: "Sensitive data", value: a.sensitiveCategories.join(", ") });
    // s.28 and reg. 9(1)(e): people can learn where data that didn't come from them came from.
    const source = indirectCollectionNotice(a);
    if (source) facts.push({ label: "Where it comes from", value: source });
    facts.push({ label: "Legal basis", value: BASIS_TEXT[a.lawfulBasis] });
    const provision = provisionOf(a);
    if (provision) facts.push({ label: "Do you have to give it?", value: provision });
    if (a.recipients) facts.push({ label: "Shared with", value: a.recipients });
    if (a.crossBorder) {
      facts.push({
        label: "Sent outside Kenya",
        value: a.transferSafeguards ? `To ${a.transferCountries}. ${a.transferSafeguards}` : `To ${a.transferCountries}.`,
      });
    }
    // s.35(3) and reg. 22(2): people are told about decisions taken without a person, and how to have one look again.
    const decisions = automatedDecisionNotice(a);
    if (decisions) facts.push({ label: "Automated decisions", value: decisions });
    // The ODPC's AI guidance: people are told AI is used, what for, and whether a person checks.
    const ai = aiUseNotice(a);
    if (ai) facts.push({ label: "Use of AI", value: ai });
    // reg. 15(1)(b) and (d): people are told the data is used for marketing, and how to opt out.
    const marketing = directMarketingNotice(a);
    if (marketing) facts.push({ label: "Marketing", value: marketing });
    facts.push({ label: "Kept for", value: a.retentionPeriod });
    if (a.securityMeasures) facts.push({ label: "Protected by", value: a.securityMeasures });
    what.push({ kind: "h3", text: a.name }, { kind: "facts", items: facts });
  }
  sections.push({ heading: "What we collect and why", blocks: what });
  // A processor receives the data, so people should be told (s.29(d)). Describing it is enough; it needn't be named.
  const unshared = activities.filter((a) => !a.recipients && (a.processors?.length ?? 0) > 0);
  if (unshared.length > 0) {
    checks.push(
      `Say who the data is shared with (Recipients). You've listed processors that handle it: ${unshared
        .map((a) => `${a.name} (${a.processors!.join(", ")})`)
        .join("; ")}.`,
    );
  }
  const undecided = activities.filter((a) => !provisionOf(a));
  if (undecided.length > 0) {
    checks.push(`Say whether people have to give the data, and what happens if they don't, for: ${names(undecided)}.`);
  }
  // The notice promises people can withdraw consent, so the organisation should know how they do.
  const byConsent = activities.filter((a) => asksForConsent(a) && a.consents);
  const unrecorded = byConsent.filter((a) => a.consents!.length === 0);
  if (unrecorded.length > 0) {
    checks.push(`Record how you ask for consent and how people withdraw it (Consent records), for: ${names(unrecorded)}.`);
  }
  const noWayOut = byConsent.filter((a) => a.consents!.length > 0 && a.consents!.some((c) => !c.withdrawal));
  if (noWayOut.length > 0) {
    checks.push(`Say how people withdraw their consent (Consent records), for: ${names(noWayOut)}.`);
  }
  // The notice tells people they can object to processing in the organisation's interests, so it should know how they do.
  const byInterest = activities.filter((a) => a.lawfulBasis === "legitimate_interests" && a.assessments);
  const unassessed = byInterest.filter((a) => a.assessments!.length === 0);
  if (unassessed.length > 0) {
    checks.push(`Assess whether your interest justifies the processing (Legitimate interests), for: ${names(unassessed)}.`);
  }
  const noObjection = byInterest.filter((a) => a.assessments!.length > 0 && a.assessments!.some((l) => !l.objection));
  if (noObjection.length > 0) {
    checks.push(`Say how people object (Legitimate interests), for: ${names(noObjection)}.`);
  }
  // The notice would go on giving legitimate interests as the basis for processing an assessment found against.
  const adverse = byInterest.filter((a) => a.assessments!.some((l) => l.outcome === "overridden"));
  if (adverse.length > 0) {
    checks.push(
      `Stop or change the processing your assessment found against, or record another lawful basis (Legitimate interests), for: ${names(adverse)}.`,
    );
  }
  const unsafeguarded = activities.filter((a) => a.crossBorder && !a.transferSafeguards);
  if (unsafeguarded.length > 0) {
    checks.push(`Say how data sent outside Kenya is protected (Safeguards), for: ${names(unsafeguarded)}.`);
  }
  // The notice says the data goes abroad, so the organisation should be able to say what lets it.
  const unbased = activities.filter((a) => a.crossBorder && a.transfers && !a.transfers.some((t) => t.basis !== "pending"));
  if (unbased.length > 0) {
    checks.push(`Record what sending data outside Kenya relies on (Transfers outside Kenya), for: ${names(unbased)}.`);
  }
  // The notice tells people about automated decisions in general terms until the record says what they are.
  const unexplained = activities.filter((a) => a.automatedDecisions && (!a.automatedDecisionLogic.trim() || !a.automatedDecisionReview.trim()));
  if (unexplained.length > 0) {
    checks.push(`Describe how automated decisions are made and how people ask for a person to look again (Automated decisions), for: ${names(unexplained)}.`);
  }
  const untoldAi = activities.filter((a) => a.usesAi && !a.aiNotice.trim());
  if (untoldAi.length > 0) {
    checks.push(`Say what people are told about the AI you use (Artificial intelligence), for: ${names(untoldAi)}.`);
  }
  // reg. 4(1)(d): asking for consent means telling people about automated decisions too.
  const consentedDecisions = activities.filter((a) => a.automatedDecisions && a.lawfulBasis === "consent");
  if (consentedDecisions.length > 0) {
    checks.push(`Make sure the consent you ask for mentions the automated decisions, for: ${names(consentedDecisions)}.`);
  }
  // The notice promises people can opt out of marketing, so it should say how (regs. 15(2), 16 and 17).
  const noOptOut = activities.filter((a) => a.directMarketing && !a.marketingOptOut.trim());
  if (noOptOut.length > 0) {
    checks.push(`Say how people opt out of marketing, free of charge (Direct marketing), for: ${names(noOptOut)}.`);
  }
  // reg. 15(1): sensitive personal data can't be used for direct marketing.
  const sensitiveMarketing = activities.filter((a) => a.directMarketing && a.sensitiveCategories.length > 0);
  if (sensitiveMarketing.length > 0) {
    checks.push(`Make sure no sensitive personal data is used for marketing (Direct marketing), for: ${names(sensitiveMarketing)}.`);
  }
  // The notice says some data comes from others, so it should say from whom (reg. 6(1)).
  const unsourced = activities.filter((a) => a.indirectCollection && !a.indirectSources.trim());
  if (unsourced.length > 0) {
    checks.push(`Say where the data that doesn't come from the person comes from (Where the data comes from), for: ${names(unsourced)}.`);
  }
  // reg. 15(1)(a): data used for direct marketing should have been collected from the person.
  const indirectMarketing = activities.filter((a) => a.directMarketing && a.indirectCollection);
  if (indirectMarketing.length > 0) {
    checks.push(`Make sure the data used for marketing was collected from the person, not from others (Direct marketing), for: ${names(indirectMarketing)}.`);
  }
  const unprotected = activities.filter((a) => !a.securityMeasures);
  if (unprotected.length > 0) {
    checks.push(`Describe the security measures for: ${names(unprotected)}.`);
  }

  // s.33(1) and reg. 13(2)(c): parents are told how their children's data is treated, and the safeguards in place.
  const children = activities.filter((a) => a.involvesChildren);
  if (children.length > 0) {
    const consent = children.some((a) => a.childCounselling)
      ? "We ask for the consent of their parent or guardian first, and check that the person agreeing is the child's parent or guardian, unless the law doesn't require it, as when a child comes to us directly for counselling or child-protection services."
      : "We ask for the consent of their parent or guardian first, and check that the person agreeing is the child's parent or guardian.";
    const blocks: NoticeBlock[] = [
      { kind: "p", text: `Where we process a child's personal data, we do so in a way that protects and advances the child's rights and best interests. ${consent}` },
    ];
    const safeguards = children.filter((a) => a.childSafeguards.trim()).map((a) => ({ label: a.name, value: a.childSafeguards.trim() }));
    if (safeguards.length > 0) blocks.push({ kind: "p", text: "How we protect children's data:" }, { kind: "facts", items: safeguards });
    sections.push({ heading: "Children", blocks });

    const unconsented = children.filter((a) => needsParentalConsent(a) && !a.parentalConsent.trim());
    if (unconsented.length > 0) {
      checks.push(`Say how a parent or guardian consents, as the Children section says they do (Children's data), for: ${names(unconsented)}.`);
    }
    const unprotectedChildren = children.filter((a) => !a.childSafeguards.trim());
    if (unprotectedChildren.length > 0) {
      checks.push(`Say how children are protected, so parents are told the safeguards (Children's data), for: ${names(unprotectedChildren)}.`);
    }
    // reg. 13(2)(b): profiling a child for direct marketing is prohibited.
    const childMarketing = children.filter((a) => a.directMarketing);
    if (childMarketing.length > 0) {
      checks.push(`Make sure no child is profiled for marketing (Direct marketing), for: ${names(childMarketing)}.`);
    }
  }

  sections.push({
    heading: "How we protect it",
    blocks: [
      {
        kind: "p",
        text: `We use technical and organisational measures to keep your personal data safe from loss, misuse and unauthorised access.${
          activities.some((a) => a.securityMeasures) ? " The measures for each use of your data are listed above." : ""
        }`,
      },
    ],
  });
  sections.push({
    heading: "If something goes wrong",
    blocks: [
      {
        kind: "p",
        text: "If your personal data is accessed or lost in a way that puts you at real risk of harm, we will tell you and the Data Commissioner, and say what we are doing about it.",
      },
    ],
  });

  // Your rights
  const consent = activities.some(asksForConsent);
  const marketing = activities.some((a) => a.directMarketing);
  const days = (kind: keyof typeof REQUEST_KINDS) => `within ${REQUEST_KINDS[kind].days} days`;
  const rights = [
    "be told how your personal data is used (this notice)",
    `see the personal data we hold about you (we'll respond ${days("access")})`,
    `have false or misleading data corrected (${days("rectification")})`,
    `have false, misleading or unneeded data deleted (${days("erasure")})`,
    `object to our processing, or ask us to restrict it (${days("objection")})`,
    `receive your data in a structured, machine-readable form, or have it sent to another organisation (${days("portability")})`,
    `stop us sharing it with others for their marketing (${days("marketing")})`,
    "not be subject to a decision based only on automated processing that significantly affects you",
  ];
  if (marketing) rights.push("opt out of our marketing at any time, free of charge");
  if (consent) rights.push("withdraw your consent at any time");
  const reach = [org.privacyEmail, org.privacyPhone].filter(Boolean).join(" or ");
  sections.push({
    heading: "Your rights",
    blocks: [
      { kind: "p", text: "Under the Data Protection Act, 2019 you have the right to:" },
      { kind: "list", items: asSentence(rights) },
      {
        kind: "p",
        text: `${reach ? `To use any of these rights, contact us at ${reach}.` : "To use any of these rights, contact us."} We may ask you to confirm who you are first. If we can't do what you ask, we'll tell you why in writing.`,
      },
    ],
  });

  sections.push({
    heading: "Complaints",
    blocks: [
      {
        kind: "p",
        text: `If you're unhappy with how we handle your personal data, please tell us. You can also complain to the Office of the Data Protection Commissioner (${ODPC_WEBSITE.replace("https://", "")}).`,
      },
    ],
  });

  sections.push({
    heading: "Changes to this notice",
    blocks: [{ kind: "p", text: `We'll update this notice when how we use personal data changes. It was last updated on ${formatDate(today)}.` }],
  });

  return {
    title: `${org.name} privacy notice`,
    audience,
    updatedOn: today,
    sections,
    covered: activities.length,
    checks,
  };
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Multi-line values (such as an address) keep their line breaks. */
function lines(s: string): string {
  return escapeHtml(s).replace(/\r?\n/g, "<br>");
}

/** The notice as a standalone HTML page, to put on a website or open in a word processor. */
export function privacyNoticeHtml(notice: PrivacyNotice): string {
  const body = notice.sections
    .map((s) => {
      const blocks = s.blocks
        .map((b) => {
          switch (b.kind) {
            case "p":
              return `<p>${lines(b.text)}</p>`;
            case "h3":
              return `<h3>${escapeHtml(b.text)}</h3>`;
            case "list":
              return `<ul>${b.items.map((i) => `<li>${lines(i)}</li>`).join("")}</ul>`;
            case "facts":
              return `<dl>${b.items.map((i) => `<dt>${escapeHtml(i.label)}</dt><dd>${lines(i.value)}</dd>`).join("")}</dl>`;
          }
        })
        .join("\n");
      return `<h2>${escapeHtml(s.heading)}</h2>\n${blocks}`;
    })
    .join("\n\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(notice.title)}</title>
<style>
body { font-family: system-ui, sans-serif; line-height: 1.5; max-width: 42rem; margin: 2rem auto; padding: 0 1rem; color: #1c1917; }
h2 { margin-top: 2rem; }
dl { display: grid; grid-template-columns: 11rem 1fr; gap: 0.25rem 1rem; }
dt { color: #57534e; }
dd { margin: 0; }
@media (max-width: 32rem) { dl { grid-template-columns: 1fr; } dd { margin-bottom: 0.5rem; } }
</style>
</head>
<body>
<h1>${escapeHtml(notice.title)}</h1>
${notice.audience ? `<p>For ${escapeHtml(notice.audience)}</p>\n` : ""}
${body}
</body>
</html>
`;
}
