import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { startDpia } from "@/app/actions/dpia";
import { deleteActivity } from "@/app/actions/ropa";
import { RecordHistory } from "@/components/activity-list";
import { DeleteButton } from "@/components/delete-button";
import { SubmitButton } from "@/components/submit-button";
import { BackLink, buttonClass, Card, ConsentStatusBadge, DpiaStatusBadge, LiaStatusBadge, PageHeader, ProcessorStatusBadge, SharingStatusBadge, TransferStatusBadge } from "@/components/ui";
import {
  AI_HIGH_RISK_CRITERIA,
  AI_USE_CHECKLIST,
  AI_USE_GAP,
  aiAssessmentDue,
  aiDpiaReviewTooLate,
  aiUseIssues,
} from "@/lib/ai-use";
import {
  AUTOMATED_DECISION_CHECKLIST,
  AUTOMATED_DECISION_GAP,
  AUTOMATED_DECISION_GROUND_DETAIL,
  AUTOMATED_DECISION_GROUNDS,
  automatedDecisionIssues,
} from "@/lib/automated-decision";
import { CHILDREN_DATA_CHECKLIST, CHILDREN_DATA_GAP, childrenDataIssues } from "@/lib/children-data";
import {
  DATA_LOCALISATION_CHECKLIST,
  DATA_LOCALISATION_GAP,
  dataLocalisationIssues,
  describeKenyaDataPurpose,
  KENYA_DATA_PURPOSE_SECTION,
  KENYA_HOSTING,
  KENYA_HOSTING_SECTION,
  type KenyaDataPurpose,
  type KenyaHosting,
  offshoreProcessors,
  withSubProcessors,
} from "@/lib/data-localisation";
import { formatDate, todayInKenya } from "@/lib/dates";
import {
  DIRECT_MARKETING_CHECKLIST,
  directMarketingGap,
  directMarketingIssues,
  MARKETING_GROUND_DETAIL,
  MARKETING_GROUNDS,
} from "@/lib/direct-marketing";
import { dpiaStatus } from "@/lib/dpia";
import {
  INDIRECT_COLLECTION_CHECKLIST,
  INDIRECT_COLLECTION_GAP,
  INDIRECT_COLLECTION_GROUND_DETAIL,
  INDIRECT_COLLECTION_GROUND_KEYS,
  INDIRECT_COLLECTION_GROUND_SECTION,
  INDIRECT_COLLECTION_GROUNDS,
  indirectCollectionIssues,
} from "@/lib/indirect-collection";
import { consentStatus, reliesOnConsent } from "@/lib/consent";
import { liaStatus, reliesOnLegitimateInterests } from "@/lib/lia";
import { processorStatus } from "@/lib/processor";
import { SHARING_DIRECTIONS, shownSharingStatus, type SharingDirection } from "@/lib/sharing";
import { shownTransferStatus } from "@/lib/transfer";
import { isCheck } from "@/lib/disposal";
import { activityAssessments, activityConsents, activityProcessors, activitySharing, activityTransfers, getActivity, getDpiaForActivity, listDisposals, listSubProcessors } from "@/lib/queries";
import { dpiaRecommended, dpiaTriggers } from "@/lib/ropa";
import { activityNextRound, describeRetention, retentionCutoff } from "@/lib/retention";
import {
  describeHealthDataCondition,
  describeSensitiveDataGround,
  involvesHealthData,
  SENSITIVE_DATA_CHECKLIST,
  SENSITIVE_DATA_GAP,
  SENSITIVE_DATA_GROUND_DETAIL,
  sensitiveDataIssues,
} from "@/lib/sensitive-data";
import { requireOrgContext } from "@/lib/session";
import { isUuid } from "@/lib/uuid";
import { ActivityForm } from "../activity-form";

export const metadata: Metadata = { title: "Edit processing activity" };

export default async function EditActivityPage({ params }: PageProps<"/ropa/[id]">) {
  const { id } = await params;
  const { org } = await requireOrgContext();
  const activity = isUuid(id) ? await getActivity(org.id, id) : null;
  if (!activity) notFound();
  const triggers = dpiaTriggers(activity);
  const recommended = dpiaRecommended(activity);
  const [dpia, processors, consents, assessments, transfers, sharing, allDisposals, subs] = await Promise.all([
    getDpiaForActivity(org.id, activity.id),
    activityProcessors(org.id, activity.id),
    activityConsents(org.id, activity.id),
    activityAssessments(org.id, activity.id),
    activityTransfers(org.id, activity.id),
    activitySharing(org.id, activity.id),
    listDisposals(org.id),
    listSubProcessors(org.id),
  ]);
  const disposals = allDisposals.filter((d) => d.activityId === activity.id);
  const today = todayInKenya();
  const period = describeRetention(activity);
  const cutoff = retentionCutoff(activity, today);
  const next = activityNextRound(activity, disposals, today);
  const decisionGaps = automatedDecisionIssues(activity);
  const aiGaps = aiUseIssues(activity, today);
  const aiDue = aiAssessmentDue(activity);
  const marketingGaps = directMarketingIssues(activity);
  const sensitiveGaps = sensitiveDataIssues(activity);
  const indirectGaps = indirectCollectionIssues(activity);
  const childrenGaps = childrenDataIssues(activity);
  const dataHolders = withSubProcessors(processors, subs);
  const kenyaGaps = dataLocalisationIssues(activity, dataHolders);
  const indirectGrounds = INDIRECT_COLLECTION_GROUND_KEYS.filter((k) => activity.indirectCollectionGrounds.includes(k));
  const sensitiveGround = describeSensitiveDataGround(activity.sensitiveDataGround);
  const healthCondition = describeHealthDataCondition(activity.healthDataCondition);

  return (
    <>
      <BackLink href="/ropa">Records of processing</BackLink>
      <PageHeader title={activity.name} actions={<DeleteButton action={deleteActivity.bind(null, activity.id)} />} />
      {dpia ? (
        <Card className="mb-6 flex max-w-3xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="font-semibold">Impact assessment</h2>
            <DpiaStatusBadge status={dpiaStatus(dpia, today)} />
          </div>
          {aiDpiaReviewTooLate(activity, dpia) && (
            <p className="order-last basis-full text-sm text-stone-700">
              This activity has a high-risk use of AI, so its DPIA should be reviewed within a year of its approval or last review.
              Set an earlier review date, or record the review if you have done one.
            </p>
          )}
          <Link href={`/dpia/${dpia.id}`} className={buttonClass.secondary}>
            Open DPIA
          </Link>
        </Card>
      ) : (
        triggers.length > 0 && (
          <Card className={`mb-6 max-w-3xl ${recommended ? "border-amber-300 bg-amber-50" : ""}`}>
            <h2 className="font-semibold">{recommended ? "A DPIA is recommended for this activity" : "Risk factors"}</h2>
            <ul className="mt-2 list-disc pl-5 text-sm text-stone-700">
              {triggers.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            {recommended && (
              <>
                <p className="mt-3 text-xs text-stone-600">
                  Section 31 of the Data Protection Act requires a DPIA before processing that is likely to result in high risk
                  to people&apos;s rights, and regulation 49 of the General Regulations lists processing considered high risk. One
                  match is enough. This is a screening prompt, not a legal determination.
                </p>
                <form action={startDpia} className="mt-4">
                  <input type="hidden" name="activityId" value={activity.id} />
                  <SubmitButton variant="secondary" pendingText="Starting…">
                    Start DPIA
                  </SubmitButton>
                </form>
              </>
            )}
          </Card>
        )
      )}
      {processors.length > 0 && (
        <Card className="mb-6 max-w-3xl">
          <h2 className="font-semibold">Processors that handle this data</h2>
          <ul className="mt-2 divide-y divide-stone-100">
            {processors.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <Link href={`/processors/${p.id}`} className="font-medium hover:underline">
                  {p.name}
                </Link>
                <ProcessorStatusBadge status={processorStatus(p, today)} />
              </li>
            ))}
          </ul>
        </Card>
      )}
      {consents.length > 0 ? (
        <Card className="mb-6 max-w-3xl">
          <h2 className="font-semibold">Consent this activity relies on</h2>
          <ul className="mt-2 divide-y divide-stone-100">
            {consents.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <Link href={`/consents/${c.id}`} className="font-medium hover:underline">
                  {c.name}
                </Link>
                <ConsentStatusBadge status={consentStatus(c, today)} />
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        reliesOnConsent(activity) && (
          <Card className="mb-6 flex max-w-3xl flex-wrap items-center justify-between gap-3 border-amber-300 bg-amber-50">
            <div>
              <h2 className="font-semibold">No consent record</h2>
              <p className="mt-1 text-sm text-stone-700">
                {activity.lawfulBasis === "consent"
                  ? "This activity relies on consent, and section 32 of the Act says it is for you to prove it was given."
                  : "This activity markets to people on their consent (s.37(1)(a)), and section 32 of the Act says it is for you to prove it was given."}
              </p>
            </div>
            <Link href={`/consents/new?activity=${activity.id}`} className={buttonClass.secondary}>
              Record the consent
            </Link>
          </Card>
        )
      )}
      {assessments.length > 0 ? (
        <Card className="mb-6 max-w-3xl">
          <h2 className="font-semibold">Legitimate interest assessments</h2>
          <ul className="mt-2 divide-y divide-stone-100">
            {assessments.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <Link href={`/lia/${l.id}`} className="font-medium hover:underline">
                  {l.name}
                </Link>
                <LiaStatusBadge status={liaStatus(l, today)} />
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        reliesOnLegitimateInterests(activity) && (
          <Card className="mb-6 flex max-w-3xl flex-wrap items-center justify-between gap-3 border-amber-300 bg-amber-50">
            <div>
              <h2 className="font-semibold">No legitimate interest assessment</h2>
              <p className="mt-1 text-sm text-stone-700">
                This activity relies on legitimate interests, which only holds if your interest outweighs the effect on the people
                concerned. An assessment is how you show it does.
              </p>
            </div>
            <Link href={`/lia/new?activity=${activity.id}`} className={buttonClass.secondary}>
              Assess it
            </Link>
          </Card>
        )
      )}
      {sharing.length > 0 && (
        <Card className="mb-6 max-w-3xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">Shared with other organisations</h2>
            <Link href={`/sharing/new?activity=${activity.id}`} className="text-sm font-medium hover:underline">
              Add another
            </Link>
          </div>
          <ul className="mt-2 divide-y divide-stone-100">
            {sharing.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>
                  <Link href={`/sharing/${s.id}`} className="font-medium hover:underline">
                    {s.recipient}
                  </Link>
                  <span className="text-stone-600"> · {SHARING_DIRECTIONS[s.direction as SharingDirection]}</span>
                </span>
                <SharingStatusBadge status={shownSharingStatus(s, activity, transfers, today)} />
              </li>
            ))}
          </ul>
        </Card>
      )}
      {transfers.length > 0 ? (
        <Card className="mb-6 max-w-3xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">Transfers outside Kenya</h2>
            <Link href={`/transfers/new?activity=${activity.id}`} className="text-sm font-medium hover:underline">
              Add another
            </Link>
          </div>
          <ul className="mt-2 divide-y divide-stone-100">
            {transfers.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>
                  <Link href={`/transfers/${t.id}`} className="font-medium hover:underline">
                    {t.recipient}
                  </Link>
                  {t.countries && <span className="text-stone-600"> · {t.countries}</span>}
                </span>
                <TransferStatusBadge status={shownTransferStatus(t, activity, today)} />
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        activity.crossBorder && (
          <Card className="mb-6 flex max-w-3xl flex-wrap items-center justify-between gap-3 border-amber-300 bg-amber-50">
            <div>
              <h2 className="font-semibold">No transfer record</h2>
              <p className="mt-1 text-sm text-stone-700">
                This activity sends data outside Kenya, which the Act allows only with appropriate safeguards or where the
                transfer is necessary. A transfer record says who receives the data and what the transfer relies on.
              </p>
            </div>
            <Link href={`/transfers/new?activity=${activity.id}`} className={buttonClass.secondary}>
              Record it
            </Link>
          </Card>
        )
      )}
      {activity.sensitiveCategories.length > 0 && (
        <Card className={`mb-6 max-w-3xl ${sensitiveGaps.length > 0 ? "border-amber-300 bg-amber-50" : ""}`}>
          <h2 className="font-semibold">Sensitive personal data</h2>
          <p className="mt-1 text-sm text-stone-700">
            {sensitiveGround && activity.sensitiveDataGround
              ? `Allowed because: ${sensitiveGround}. ${SENSITIVE_DATA_GROUND_DETAIL[activity.sensitiveDataGround]}`
              : `This activity involves ${activity.sensitiveCategories.join(", ").toLowerCase()}. Section 45 of the Act allows sensitive personal data to be processed only on the grounds it lists.`}
          </p>
          {activity.sensitiveDataBasis && <p className="mt-1 text-sm text-stone-700">Rests on: {activity.sensitiveDataBasis}</p>}
          {involvesHealthData(activity) && healthCondition && (
            <p className="mt-1 text-sm text-stone-700">Health data handled: {healthCondition}.</p>
          )}
          {activity.sensitiveDataSafeguards && <p className="mt-1 text-sm text-stone-700">Safeguards: {activity.sensitiveDataSafeguards}</p>}
          {sensitiveGaps.length > 0 && (
            <>
              <h3 className="mt-3 text-sm font-medium">What the record still needs</h3>
              <ul className="mt-1 list-disc pl-5 text-sm text-stone-700">
                {sensitiveGaps.map((g) => (
                  <li key={g}>{SENSITIVE_DATA_GAP[g]}</li>
                ))}
              </ul>
            </>
          )}
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-medium">What the Act and the Regulations ask</summary>
            <ul className="mt-2 list-disc pl-5 text-stone-700">
              {SENSITIVE_DATA_CHECKLIST.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </details>
        </Card>
      )}
      {activity.indirectCollection && (
        <Card className={`mb-6 max-w-3xl ${indirectGaps.length > 0 ? "border-amber-300 bg-amber-50" : ""}`}>
          <h2 className="font-semibold">Data collected from others</h2>
          <p className="mt-1 text-sm text-stone-700">
            {activity.indirectSources
              ? `Comes from: ${activity.indirectSources}`
              : "Some of this activity's data comes from someone other than the person it's about. Section 28 of the Act expects data to come from the person, unless one of the grounds in s.28(2) applies."}
          </p>
          {indirectGrounds.length > 0 && (
            <>
              <h3 className="mt-3 text-sm font-medium">Allowed because</h3>
              <ul className="mt-1 list-disc pl-5 text-sm text-stone-700">
                {indirectGrounds.map((g) => (
                  <li key={g}>
                    {INDIRECT_COLLECTION_GROUNDS[g]} ({INDIRECT_COLLECTION_GROUND_SECTION[g]}). {INDIRECT_COLLECTION_GROUND_DETAIL[g]}
                  </li>
                ))}
              </ul>
            </>
          )}
          {activity.role === "processor" && indirectGrounds.length === 0 && (
            <p className="mt-1 text-sm text-stone-700">As a processor, you collect on the controller&apos;s instructions; the controller says what allows it.</p>
          )}
          {activity.indirectCollectionNotice && (
            <p className="mt-1 text-sm text-stone-700">How people are told: {activity.indirectCollectionNotice}</p>
          )}
          {indirectGaps.length > 0 && (
            <>
              <h3 className="mt-3 text-sm font-medium">What the record still needs</h3>
              <ul className="mt-1 list-disc pl-5 text-sm text-stone-700">
                {indirectGaps.map((g) => (
                  <li key={g}>{INDIRECT_COLLECTION_GAP[g]}</li>
                ))}
              </ul>
            </>
          )}
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-medium">What the Act and the Regulations ask</summary>
            <ul className="mt-2 list-disc pl-5 text-stone-700">
              {INDIRECT_COLLECTION_CHECKLIST.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </details>
        </Card>
      )}
      {activity.involvesChildren && (
        <Card className={`mb-6 max-w-3xl ${childrenGaps.length > 0 ? "border-amber-300 bg-amber-50" : ""}`}>
          <h2 className="font-semibold">Children&apos;s data</h2>
          <p className="mt-1 text-sm text-stone-700">
            Section 33 of the Act lets a child&apos;s data be processed only with a parent&apos;s or guardian&apos;s consent, and in a way
            that protects and advances the child&apos;s rights and best interests.
          </p>
          {activity.childAgeCheck && <p className="mt-1 text-sm text-stone-700">How a child&apos;s data is told apart: {activity.childAgeCheck}</p>}
          {activity.childCounselling && (
            <p className="mt-1 text-sm text-stone-700">
              Only counselling or child protection services for children, so a parent&apos;s consent may not be needed (s.33(4)).
            </p>
          )}
          {activity.parentalConsent ? (
            <p className="mt-1 text-sm text-stone-700">How a parent or guardian consents: {activity.parentalConsent}</p>
          ) : (
            activity.role === "processor" &&
            !activity.childCounselling && (
              <p className="mt-1 text-sm text-stone-700">As a processor, you act on the controller&apos;s instructions; the controller gets the parent&apos;s consent.</p>
            )
          )}
          {activity.childSafeguards && <p className="mt-1 text-sm text-stone-700">How children are protected: {activity.childSafeguards}</p>}
          {childrenGaps.length > 0 && (
            <>
              <h3 className="mt-3 text-sm font-medium">What the record still needs</h3>
              <ul className="mt-1 list-disc pl-5 text-sm text-stone-700">
                {childrenGaps.map((g) => (
                  <li key={g}>{CHILDREN_DATA_GAP[g]}</li>
                ))}
              </ul>
            </>
          )}
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-medium">What the Act and the Regulations ask</summary>
            <ul className="mt-2 list-disc pl-5 text-stone-700">
              {CHILDREN_DATA_CHECKLIST.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </details>
        </Card>
      )}
      {activity.kenyaDataPurpose && (
        <Card className={`mb-6 max-w-3xl ${kenyaGaps.length > 0 ? "border-amber-300 bg-amber-50" : ""}`}>
          <h2 className="font-semibold">Kept in Kenya</h2>
          <p className="mt-1 text-sm text-stone-700">
            For: {describeKenyaDataPurpose(activity)} ({KENYA_DATA_PURPOSE_SECTION[activity.kenyaDataPurpose as KenyaDataPurpose]}). Regulation 26
            says this data is processed through a server and data centre in Kenya, or has at least one serving copy kept in a data centre in Kenya.
          </p>
          {activity.kenyaHosting && (
            <p className="mt-1 text-sm text-stone-700">
              {KENYA_HOSTING[activity.kenyaHosting as KenyaHosting]} ({KENYA_HOSTING_SECTION[activity.kenyaHosting as KenyaHosting]}).
            </p>
          )}
          {activity.kenyaDataCentre && <p className="mt-1 text-sm text-stone-700">Data centre in Kenya: {activity.kenyaDataCentre}</p>}
          {offshoreProcessors(dataHolders).length > 0 && (
            <p className="mt-1 text-sm text-stone-700">
              Processors holding the data outside Kenya: {offshoreProcessors(dataHolders).map((p) => p.name).join(", ")}.
            </p>
          )}
          {kenyaGaps.length > 0 && (
            <>
              <h3 className="mt-3 text-sm font-medium">What the record still needs</h3>
              <ul className="mt-1 list-disc pl-5 text-sm text-stone-700">
                {kenyaGaps.map((g) => (
                  <li key={g}>{DATA_LOCALISATION_GAP[g]}</li>
                ))}
              </ul>
            </>
          )}
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-medium">What the Act and the Regulations ask</summary>
            <ul className="mt-2 list-disc pl-5 text-stone-700">
              {DATA_LOCALISATION_CHECKLIST.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </details>
        </Card>
      )}
      {activity.automatedDecisions && (
        <Card className={`mb-6 max-w-3xl ${decisionGaps.length > 0 ? "border-amber-300 bg-amber-50" : ""}`}>
          <h2 className="font-semibold">Automated decisions</h2>
          <p className="mt-1 text-sm text-stone-700">
            {activity.automatedDecisionGround
              ? `Allowed because: ${AUTOMATED_DECISION_GROUNDS[activity.automatedDecisionGround]}. ${AUTOMATED_DECISION_GROUND_DETAIL[activity.automatedDecisionGround]}`
              : "This activity takes decisions about people by automated means alone. Section 35 of the Act gives people the right not to be subject to them, unless an exception applies."}
          </p>
          {decisionGaps.length > 0 && (
            <>
              <h3 className="mt-3 text-sm font-medium">What the record still needs</h3>
              <ul className="mt-1 list-disc pl-5 text-sm text-stone-700">
                {decisionGaps.map((g) => (
                  <li key={g}>{AUTOMATED_DECISION_GAP[g]}</li>
                ))}
              </ul>
            </>
          )}
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-medium">What the Act and the Regulations ask</summary>
            <ul className="mt-2 list-disc pl-5 text-stone-700">
              {AUTOMATED_DECISION_CHECKLIST.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </details>
        </Card>
      )}
      {activity.usesAi && (
        <Card className={`mb-6 max-w-3xl ${aiGaps.length > 0 ? "border-amber-300 bg-amber-50" : ""}`}>
          <h2 className="font-semibold">Artificial intelligence</h2>
          <p className="mt-1 text-sm text-stone-700">
            {activity.aiRisk === "high"
              ? "A high-risk use of AI, which needs a DPIA."
              : activity.aiRisk
                ? "Recorded as not high risk."
                : "Nobody has decided yet whether this use is high risk."}
            {activity.aiAssessedOn && ` Last assessed on ${formatDate(activity.aiAssessedOn)}.`}
            {aiDue && aiDue > today && ` Assess it again by ${formatDate(aiDue)}.`}
          </p>
          {aiGaps.length > 0 && (
            <>
              <h3 className="mt-3 text-sm font-medium">What the record still needs</h3>
              <ul className="mt-1 list-disc pl-5 text-sm text-stone-700">
                {aiGaps.map((g) => (
                  <li key={g}>{AI_USE_GAP[g]}</li>
                ))}
              </ul>
            </>
          )}
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-medium">What the ODPC&apos;s guidance asks</summary>
            <ul className="mt-2 list-disc pl-5 text-stone-700">
              {AI_USE_CHECKLIST.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <p className="mt-3 font-medium">A use is high risk if any of these is true</p>
            <ul className="mt-1 list-disc pl-5 text-stone-700">
              {AI_HIGH_RISK_CRITERIA.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </details>
        </Card>
      )}
      {activity.directMarketing && (
        <Card className={`mb-6 max-w-3xl ${marketingGaps.length > 0 ? "border-amber-300 bg-amber-50" : ""}`}>
          <h2 className="font-semibold">Direct marketing</h2>
          <p className="mt-1 text-sm text-stone-700">
            {activity.marketingGround
              ? `Allowed because: ${MARKETING_GROUNDS[activity.marketingGround]}. ${MARKETING_GROUND_DETAIL[activity.marketingGround]}`
              : "This activity uses personal data to market to people. Section 37 of the Act allows that only with their express consent, or where a written law authorises it and they were told when their data was collected."}
          </p>
          {marketingGaps.length > 0 && (
            <>
              <h3 className="mt-3 text-sm font-medium">What the record still needs</h3>
              <ul className="mt-1 list-disc pl-5 text-sm text-stone-700">
                {marketingGaps.map((g) => (
                  <li key={g}>{directMarketingGap(activity, g)}</li>
                ))}
              </ul>
            </>
          )}
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-medium">What the Act and the Regulations ask</summary>
            <ul className="mt-2 list-disc pl-5 text-stone-700">
              {DIRECT_MARKETING_CHECKLIST.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </details>
        </Card>
      )}
      <Card className="mb-6 max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Disposal</h2>
            <p className="mt-1 text-sm text-stone-700">Kept for: {activity.retentionPeriod}</p>
            {period && cutoff && (
              <p className="mt-1 text-sm text-stone-700">
                As a length: {period}. Today, that is anything from before {formatDate(cutoff)}.
              </p>
            )}
            {next && (
              <p className={next.due ? "mt-1 text-sm font-medium text-amber-800" : "mt-1 text-sm text-stone-700"}>
                {next.due ? `The next round was due on ${formatDate(next.on)}.` : `Next round: ${formatDate(next.on)}.`}
              </p>
            )}
          </div>
          <Link href={`/disposals/new?activity=${activity.id}`} className={buttonClass.secondary}>
            Record a round
          </Link>
        </div>
        {disposals.length > 0 ? (
          <ul className="mt-2 divide-y divide-stone-100">
            {disposals.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <Link href={`/disposals/${d.id}`} className="font-medium hover:underline">
                  {formatDate(d.disposedOn)}
                </Link>
                <span className="text-stone-600">{isCheck(d) ? `Checked, nothing had to go: ${d.description}` : d.description}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-stone-600">No disposals or checks recorded for this activity.</p>
        )}
      </Card>
      <ActivityForm activity={activity} />
      <RecordHistory orgId={org.id} subjectId={activity.id} />
    </>
  );
}
