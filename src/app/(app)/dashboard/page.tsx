import type { Metadata } from "next";
import Link from "next/link";
import { Countdown } from "@/components/countdown";
import { CHECK_ANSWER } from "@/components/registration-check";
import { BreachStatusBadge, buttonClass, Card, cx, PageHeader, Pill, StatusBadge } from "@/components/ui";
import { activitiesWithAiUseIssues, aiDpiaReviewTooLate, aiUseTodo } from "@/lib/ai-use";
import { activitiesWithAutomatedDecisionIssues, automatedDecisionTodo } from "@/lib/automated-decision";
import { activitiesWithDirectMarketingIssues, directMarketingTodo } from "@/lib/direct-marketing";
import { activitiesWithChildrenDataIssues, childrenDataTodo } from "@/lib/children-data";
import { activitiesWithDataLocalisationIssues, dataLocalisationTodo, processorsByActivity } from "@/lib/data-localisation";
import { activitiesWithIndirectCollectionIssues, indirectCollectionTodo } from "@/lib/indirect-collection";
import { activitiesWithSensitiveDataIssues, sensitiveDataTodo } from "@/lib/sensitive-data";
import { breachStatus, CHECK_LISTED_DATA, listedDataUnchecked, notificationDeadline, NOTIFY_WHOM, outstandingTasks } from "@/lib/breach";
import { awaitsResponse, complaintStatus, daysToAct, kindInfo as complaintKindInfo } from "@/lib/complaint";
import { activitiesWithoutConsent, consentStatus } from "@/lib/consent";
import { formatDate, formatDateTime, todayInKenya } from "@/lib/dates";
import { disposalStatus, latestRoundByActivity } from "@/lib/disposal";
import { FEE_BANDS, ODPC_FEES, REGISTRATION_ROLES, feeBand, formatKsh, type RegistrationRole } from "@/lib/dpa";
import { dpiaStatus, odpcReview } from "@/lib/dpia";
import { dpoIssues, dpoTodo } from "@/lib/dpo";
import { activitiesWithoutAssessment, liaStatus, stillReliedOn } from "@/lib/lia";
import { daysToNotify, roleLabel } from "@/lib/particulars";
import { policyStatus, publicationIssue } from "@/lib/policy";
import { processorStatus } from "@/lib/processor";
import { applyForDrafts, nothingFiled, registrationTodo, savedCheck } from "@/lib/saved-registration-check";
import { internalComplaintGaps, internalComplaintName, internalComplaintStatus } from "@/lib/internal-complaint";
import { sharingGaps, sharingStatus } from "@/lib/sharing";
import { activitiesWithoutTransfer, recipientsWithoutTransfer, shownTransferStatus } from "@/lib/transfer";
import {
  listActivities,
  listBreaches,
  listComplaints,
  listInternalComplaints,
  listDpias,
  listConsentRecords,
  listInterestAssessments,
  listParticularChanges,
  listSharing,
  listTransfers,
  listDisposals,
  listPolicies,
  listProcessorLinks,
  listProcessors,
  listRegistrations,
  listSubjectRequests,
  listSubProcessors,
  listTrainingSessions,
  recentReminders,
  recentReviewReminders,
} from "@/lib/queries";
import { daysUntilExpiry, registrationStatus, STATUS_SEVERITY, worstStatus } from "@/lib/registration";
import { dpiaRecommended } from "@/lib/ropa";
import { retentionRoundsDue } from "@/lib/retention";
import { requireOrgContext } from "@/lib/session";
import { authorityUnrecorded, daysToRespond, formatDaysLeft, isOpen, kindInfo, liftedUntold, requestStatus, thirdPartiesOutstanding } from "@/lib/subject-request";
import { refreshedIds, trainingStatus } from "@/lib/training";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { org } = await requireOrgContext();
  const today = todayInKenya();
  const now = new Date();
  const [regs, changes, activities, renewalReminders, reviewReminders, breaches, dpias, requests, processors, training, consents, complaints, disposals, policies, assessments, transfers, processorLinks, subProcessors, sharing, internalComplaints] = await Promise.all([
    listRegistrations(org.id),
    listParticularChanges(org.id),
    listActivities(org.id),
    recentReminders(org.id),
    recentReviewReminders(org.id),
    listBreaches(org.id),
    listDpias(org.id),
    listSubjectRequests(org.id),
    listProcessors(org.id),
    listTrainingSessions(org.id),
    listConsentRecords(org.id),
    listComplaints(org.id),
    listDisposals(org.id),
    listPolicies(org.id),
    listInterestAssessments(org.id),
    listTransfers(org.id),
    listProcessorLinks(org.id),
    listSubProcessors(org.id),
    listSharing(org.id),
    listInternalComplaints(org.id),
  ]);
  const urgentBreaches = breaches
    .map((b) => ({ ...b, status: breachStatus(b, now), deadline: notificationDeadline(b) }))
    .filter((b) => b.status === "open" || b.status === "overdue")
    .sort((a, b) => a.deadline.getTime() - b.deadline.getTime());

  const regRows = regs
    .map((r) => ({ ...r, status: registrationStatus(r, today), daysLeft: daysUntilExpiry(r, today) }))
    .sort((a, b) => STATUS_SEVERITY[b.status] - STATUS_SEVERITY[a.status]);
  const regStatuses = regRows.map((r) => r.status);
  const headline = worstStatus(regStatuses);
  const check = savedCheck(org, today);
  const unfiled = nothingFiled(regStatuses);
  const exempt = unfiled && Boolean(check?.exempt);
  const reminders = [
    ...renewalReminders.map((r) => ({
      ...r,
      text: `${REGISTRATION_ROLES[r.role as RegistrationRole]} · ${
        r.thresholdDays > 0 ? `${r.thresholdDays}-day notice` : r.thresholdDays === 0 ? "expiry-day notice" : `${-r.thresholdDays} days overdue`
      }`,
    })),
    ...reviewReminders.map((r) => ({ ...r, id: r.sentAt.toISOString(), text: `Reviews · ${r.items} due` })),
  ]
    .sort((a, b) => b.sentAt.getTime() - a.sentAt.getTime())
    .slice(0, 5);
  const assessed = new Set(dpias.map((d) => d.dpia.activityId));
  const needsDpia = activities.filter((a) => dpiaRecommended(a) && !assessed.has(a.id));
  const sensitive = activities.filter((a) => a.sensitiveCategories.length > 0);
  const crossBorder = activities.filter((a) => a.crossBorder);

  const todos: { text: string; href: string }[] = [];
  for (const b of breaches) {
    if (urgentBreaches.some((u) => u.id === b.id)) continue; // shown in the banner
    for (const task of outstandingTasks(b)) todos.push({ text: `${task}: ${b.title}`, href: `/breaches/${b.id}` });
    if (listedDataUnchecked(b)) todos.push({ text: `${CHECK_LISTED_DATA}: ${b.title}`, href: `/breaches/${b.id}` });
  }
  const openRequests = requests
    .filter((r) => isOpen(requestStatus(r, today)))
    .map((r) => ({ ...r, daysLeft: daysToRespond(r, today) }))
    // Those with no set time come last.
    .sort((a, b) => (a.daysLeft ?? Number.MAX_SAFE_INTEGER) - (b.daysLeft ?? Number.MAX_SAFE_INTEGER));
  for (const r of openRequests) {
    todos.push({
      text: `Respond to the ${kindInfo(r.kind).short} from ${r.requesterName} (${r.daysLeft === null ? `received ${formatDate(r.receivedOn)}` : formatDaysLeft(r.daysLeft)})`,
      href: `/requests/${r.id}`,
    });
  }
  for (const r of requests.filter(thirdPartiesOutstanding)) {
    todos.push({
      text: `Record whether third parties were told about the ${kindInfo(r.kind).short} from ${r.requesterName}`,
      href: `/requests/${r.id}`,
    });
  }
  // An open request is already listed, and its page asks.
  for (const r of requests.filter((r) => r.outcome && authorityUnrecorded(r))) {
    todos.push({ text: `Record what shows ${r.representative} may act for ${r.requesterName}`, href: `/requests/${r.id}` });
  }
  for (const r of requests.filter(liftedUntold)) {
    todos.push({ text: `Tell ${r.requesterName} their data is no longer restricted, and record it`, href: `/requests/${r.id}` });
  }
  const openComplaints = complaints
    .filter((c) => awaitsResponse(complaintStatus(c, today)))
    .map((c) => ({ ...c, daysLeft: daysToAct(c, today) }))
    .sort((a, b) => a.daysLeft - b.daysLeft);
  for (const c of openComplaints) {
    const info = complaintKindInfo(c.kind);
    todos.push({ text: `${info.todo} the ODPC ${info.short} (${formatDaysLeft(c.daysLeft)})`, href: `/complaints/${c.id}` });
  }
  // The longest wait first.
  for (const c of [...internalComplaints].reverse()) {
    const href = `/internal-complaints/${c.id}`;
    const status = internalComplaintStatus(c, today);
    if (status === "overdue") todos.push({ text: `Reply to ${internalComplaintName(c)}, which you meant to answer by ${formatDate(c.replyBy)}`, href });
    else if (status === "open") todos.push({ text: `Look into ${internalComplaintName(c)} and reply`, href });
    else if (internalComplaintGaps(c).length > 0) todos.push({ text: `Finish the record of ${internalComplaintName(c)}`, href });
  }
  const unnotified = changes
    .filter((c) => !c.notifiedOn)
    .map((c) => ({ ...c, daysLeft: daysToNotify(c, today) }))
    .sort((a, b) => a.daysLeft - b.daysLeft);
  for (const c of unnotified) {
    todos.push({ text: `Tell the ODPC about the change to ${roleLabel(c.role)} (${formatDaysLeft(c.daysLeft)})`, href: `/registrations/changes/${c.id}` });
  }
  const toRegister = registrationTodo(check, regStatuses);
  if (toRegister) todos.push(toRegister);
  for (const r of regRows) {
    const role = REGISTRATION_ROLES[r.role as RegistrationRole].toLowerCase();
    if (r.status === "expired") todos.push({ text: `Renew your ${role} registration. It has expired.`, href: `/registrations/${r.id}` });
    else if (r.status === "expiring_soon" || r.status === "renewal_due")
      todos.push({ text: `Renew your ${role} registration (${r.daysLeft} days left)`, href: `/registrations/${r.id}` });
    else if (r.status === "not_started" && applyForDrafts(check)) todos.push({ text: `Apply for your ${role} registration`, href: `/registrations/${r.id}` });
  }
  if (activities.length === 0) todos.push({ text: "Start your Record of Processing Activities", href: "/ropa/templates" });
  if (needsDpia.length > 0)
    todos.push({ text: `Start a DPIA for ${needsDpia.length} ${needsDpia.length === 1 ? "activity" : "activities"} flagged as high risk`, href: "/dpia" });
  for (const { dpia } of dpias) {
    const status = dpiaStatus(dpia, today);
    if (status === "draft") todos.push({ text: `Finish and approve the DPIA: ${dpia.title}`, href: `/dpia/${dpia.id}` });
    else if (status === "review_due") todos.push({ text: `Review the DPIA: ${dpia.title}`, href: `/dpia/${dpia.id}` });
    const review = odpcReview(dpia, today);
    if (review?.state === "waiting")
      todos.push({ text: `Wait for the ODPC's reply on the DPIA until ${formatDate(review.lastDay)}: ${dpia.title}`, href: `/dpia/${dpia.id}` });
  }
  for (const { activity, issues } of activitiesWithAutomatedDecisionIssues(activities)) {
    todos.push({ text: automatedDecisionTodo(activity, issues), href: `/ropa/${activity.id}` });
  }
  for (const { activity, issues } of activitiesWithAiUseIssues(activities, today)) {
    todos.push({ text: aiUseTodo(activity, issues), href: `/ropa/${activity.id}` });
  }
  for (const { dpia } of dpias) {
    const activity = activities.find((a) => a.id === dpia.activityId);
    if (activity && aiDpiaReviewTooLate(activity, dpia))
      todos.push({ text: `Bring forward the review of the DPIA to within a year, as it covers high-risk AI: ${dpia.title}`, href: `/dpia/${dpia.id}` });
  }
  for (const { activity, issues } of activitiesWithDirectMarketingIssues(activities)) {
    todos.push({ text: directMarketingTodo(activity, issues), href: `/ropa/${activity.id}` });
  }
  for (const { activity, issues } of activitiesWithSensitiveDataIssues(activities)) {
    todos.push({ text: sensitiveDataTodo(activity, issues), href: `/ropa/${activity.id}` });
  }
  for (const { activity, issues } of activitiesWithIndirectCollectionIssues(activities)) {
    todos.push({ text: indirectCollectionTodo(activity, issues), href: `/ropa/${activity.id}` });
  }
  for (const { activity, issues } of activitiesWithChildrenDataIssues(activities)) {
    todos.push({ text: childrenDataTodo(activity, issues), href: `/ropa/${activity.id}` });
  }
  const processorsOf = processorsByActivity(processors, processorLinks, subProcessors);
  for (const { activity, issues } of activitiesWithDataLocalisationIssues(activities, (a) => processorsOf(a.id))) {
    todos.push({ text: dataLocalisationTodo(activity, issues), href: `/ropa/${activity.id}` });
  }
  for (const a of activitiesWithoutConsent(activities, consents)) {
    todos.push({ text: `Record how you get consent for ${a.name}`, href: `/consents/new?activity=${a.id}` });
  }
  for (const c of consents) {
    const status = consentStatus(c, today);
    if (status === "incomplete") todos.push({ text: `Complete the consent record: ${c.name}`, href: `/consents/${c.id}` });
    else if (status === "review_due") todos.push({ text: `Review the consent wording: ${c.name}`, href: `/consents/${c.id}` });
  }
  for (const a of activitiesWithoutAssessment(activities, assessments)) {
    todos.push({ text: `Assess your legitimate interest in ${a.name}`, href: `/lia/new?activity=${a.id}` });
  }
  for (const l of assessments) {
    const status = liaStatus(l, today);
    if (status === "incomplete") todos.push({ text: `Finish the legitimate interest assessment: ${l.name}`, href: `/lia/${l.id}` });
    else if (stillReliedOn(l, activities.find((a) => a.id === l.activityId))) {
      todos.push({ text: `Stop or change the processing your assessment found against: ${l.name}`, href: `/lia/${l.id}` });
    }
    else if (status === "review_due") todos.push({ text: `Review the legitimate interest assessment: ${l.name}`, href: `/lia/${l.id}` });
  }
  const uncontracted = processors.filter((p) => processorStatus(p, today) === "no_contract");
  if (uncontracted.length === 1) {
    todos.push({ text: `Sign a written contract with your processor ${uncontracted[0].name}`, href: `/processors/${uncontracted[0].id}` });
  } else if (uncontracted.length > 1) {
    todos.push({ text: `Sign written contracts with ${uncontracted.length} processors that don't have one`, href: "/processors" });
  }
  for (const p of processors) {
    if (processorStatus(p, today) === "review_due") todos.push({ text: `Review your contract with ${p.name}`, href: `/processors/${p.id}` });
    const unauthorised = subProcessors.filter((s) => s.processorId === p.id && !s.authorisedOn);
    if (unauthorised.length > 0) {
      todos.push({
        text: `Decide whether ${p.name} may use ${unauthorised.length === 1 ? unauthorised[0].name : `${unauthorised.length} sub-processors`}`,
        href: `/processors/${p.id}`,
      });
    }
    const linked = activities.filter((a) => processorLinks.some((l) => l.processorId === p.id && l.activityId === a.id));
    const subs = subProcessors.filter((s) => s.processorId === p.id);
    if (subs.some((s) => s.outsideKenya)) {
      // With nothing linked there is no activity to check the transfer against.
      if (linked.length === 0) {
        todos.push({ text: `Link the activities ${p.name} handles: it uses a sub-processor outside Kenya`, href: `/processors/${p.id}` });
      }
      for (const a of linked.filter((x) => !x.crossBorder)) {
        todos.push({ text: `Check whether ${a.name} sends data outside Kenya: ${p.name} uses a sub-processor abroad`, href: `/ropa/${a.id}` });
      }
    }
    for (const s of recipientsWithoutTransfer(subs, linked, transfers)) {
      todos.push({ text: `Record the transfer outside Kenya to ${s.name}, which ${p.name} uses`, href: `/processors/${p.id}` });
    }
  }
  for (const a of activitiesWithoutTransfer(activities, transfers)) {
    todos.push({ text: `Record what the transfer outside Kenya relies on for ${a.name}`, href: `/transfers/new?activity=${a.id}` });
  }
  for (const t of transfers) {
    const status = shownTransferStatus(t, activities.find((a) => a.id === t.activityId) ?? null, today);
    if (status === "incomplete") todos.push({ text: `Finish the record of the transfer to ${t.recipient}`, href: `/transfers/${t.id}` });
    else if (status === "review_due") todos.push({ text: `Review the transfer to ${t.recipient}`, href: `/transfers/${t.id}` });
  }
  for (const s of sharing) {
    const status = sharingStatus(s, today);
    const href = `/sharing/${s.id}`;
    const unfinished = sharingGaps(s, activities.find((a) => a.id === s.activityId) ?? null, transfers).length > 0;
    if (status === "no_agreement") todos.push({ text: `Sign a data sharing agreement with ${s.recipient}`, href });
    else if (unfinished) todos.push({ text: `Finish the record of sharing data with ${s.recipient}`, href });
    else if (status === "review_due") todos.push({ text: `Review the data sharing with ${s.recipient}`, href });
  }
  const roundsDue = retentionRoundsDue(activities, disposals, today);
  // Where retention periods already name the rounds that are due, they say it more precisely.
  if (activities.length > 0 && disposals.length === 0 && roundsDue.length === 0) {
    todos.push({ text: "Check for personal data past its retention period, and record what you dispose of or that nothing had to go", href: "/disposals" });
  }
  for (const { activity, on } of roundsDue) {
    todos.push({
      text: `Go through ${activity.name} for data past its retention period (due ${formatDate(on)})`,
      href: `/disposals/new?activity=${activity.id}`,
    });
  }
  const lastRound = latestRoundByActivity(disposals);
  for (const d of disposals) {
    if (disposalStatus(d, lastRound, today) === "next_due") {
      todos.push({ text: `Go through your data for disposal again (due ${formatDate(d.nextOn)})`, href: `/disposals/${d.id}` });
    }
  }
  if (training.length === 0) todos.push({ text: "Record the data protection training your staff have had", href: "/training" });
  const refreshed = refreshedIds(training);
  for (const s of training) {
    if (trainingStatus(s, refreshed, today) === "refresher_due") {
      todos.push({ text: `Hold the refresher for ${s.title} (due ${formatDate(s.refresherOn)})`, href: `/training/${s.id}` });
    }
  }
  if (policies.length === 0) todos.push({ text: "Record your data protection policy and who approved it", href: "/policies" });
  for (const p of policies) {
    const status = policyStatus(p, today);
    if (status === "draft") todos.push({ text: `Get your policy approved: ${p.title}`, href: `/policies/${p.id}` });
    else if (status === "review_due") todos.push({ text: `Review your policy: ${p.title} (due ${formatDate(p.reviewOn)})`, href: `/policies/${p.id}` });
    const publication = publicationIssue(p);
    if (publication) todos.push({ text: `${publication === "outdated" ? "Publish the new version of" : "Publish"} your policy: ${p.title}`, href: `/policies/${p.id}` });
  }
  for (const issue of dpoIssues(org)) todos.push({ text: dpoTodo(issue), href: "/settings#dpo" });

  return (
    <>
      <PageHeader
        title="Compliance overview"
        description={`${org.name} · as of ${formatDate(today)}`}
        actions={
          <Link href="/report" className={buttonClass.secondary}>
            Compliance report
          </Link>
        }
      />

      {urgentBreaches.length > 0 && (
        <Card className="mb-4 border-red-300 bg-red-50">
          <h2 className="font-semibold text-red-900">Breach notification deadline running</h2>
          <ul className="mt-3 divide-y divide-red-200">
            {urgentBreaches.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <Link href={`/breaches/${b.id}`} className="font-medium hover:underline">
                    {b.title}
                  </Link>
                  <p className="text-sm text-stone-700">Notify {NOTIFY_WHOM[b.role as RegistrationRole]} by {formatDateTime(b.deadline)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={cx("text-sm font-semibold", b.status === "overdue" ? "text-red-800" : "text-orange-900")}>
                    <Countdown deadline={b.deadline.toISOString()} now={now.toISOString()} />
                  </span>
                  <BreachStatusBadge status={b.status} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">ODPC registration</h2>
            {exempt ? <Pill>Probably exempt</Pill> : <StatusBadge status={headline} />}
          </div>
          {unfiled && check ? (
            <p className="mt-4 text-sm text-stone-600">
              {CHECK_ANSWER[check.result.outcome].title}, going by the answers saved on {formatDate(check.checkedOn)}.
              {check.outOfDate && " That was over a year ago, so check again."}{" "}
              <Link href="/registrations" className={buttonClass.link}>
                See why
              </Link>
            </p>
          ) : regRows.length === 0 && (
            <p className="mt-4 text-sm text-stone-600">
              No registration recorded yet. Most organisations that process personal data must register with the ODPC as
              a data controller, a data processor, or both.{" "}
              <Link href="/registrations/check" className={buttonClass.link}>
                Check whether you need to
              </Link>
            </p>
          )}
          {regRows.length > 0 && (
            <ul className="mt-4 divide-y divide-stone-100">
              {regRows.map((r) => (
                <li key={r.id} className="flex items-center justify-between py-3">
                  <div>
                    <Link href={`/registrations/${r.id}`} className="font-medium hover:underline">
                      {REGISTRATION_ROLES[r.role as RegistrationRole]}
                    </Link>
                    <p className="text-sm text-stone-600">
                      {r.expiresOn ? (
                        <>
                          Expires {formatDate(r.expiresOn)}
                          {r.daysLeft !== null &&
                            (r.daysLeft >= 0 ? ` · ${r.daysLeft} days left` : ` · ${-r.daysLeft} days overdue`)}
                        </>
                      ) : r.appliedOn ? (
                        `Applied ${formatDate(r.appliedOn)}`
                      ) : (
                        "Not yet applied"
                      )}
                    </p>
                  </div>
                  <StatusBadge status={r.status} />
                </li>
              ))}
            </ul>
          )}
          {!exempt && (
            <p className="mt-4 text-xs text-stone-500">
              Indicative renewal fee ({FEE_BANDS[feeBand(org)].toLowerCase()}): {formatKsh(ODPC_FEES[feeBand(org)].renewal)}
            </p>
          )}
        </Card>

        <Card>
          <h2 className="font-semibold">Next steps</h2>
          {todos.length === 0 ? (
            <p className="mt-4 text-sm text-stone-600">Nothing outstanding. Your reminders will flag the next renewal.</p>
          ) : (
            <ol className="mt-4 space-y-3">
              {todos.map((t) => (
                <li key={`${t.href} ${t.text}`} className="flex gap-2 text-sm">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand-600" aria-hidden />
                  <Link href={t.href} className="hover:underline">
                    {t.text}
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Processing activities" value={activities.length} href="/ropa" />
        <Stat label="DPIAs outstanding" value={needsDpia.length} href="/dpia" warn={needsDpia.length > 0} />
        <Stat label="Involve sensitive data" value={sensitive.length} href="/ropa?filter=sensitive" />
        <Stat label="Transfers outside Kenya" value={crossBorder.length} href="/ropa?filter=cross-border" />
      </div>

      <Card className="mt-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Recent reminders</h2>
          <Link href="/settings" className={buttonClass.link}>
            Reminder settings
          </Link>
        </div>
        {reminders.length === 0 ? (
          <p className="mt-4 text-sm text-stone-600">
            None sent yet. Reminders go out 90, 60, 30, 14, 7 and 1 days before a certificate expires, and when a review comes due.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-stone-100 text-sm">
            {reminders.map((r) => (
              <li key={r.id} className="flex justify-between gap-4 py-2">
                <span>{r.text}</span>
                <span className="text-stone-500">
                  {r.recipients.join(", ")} · {r.sentAt.toLocaleDateString("en-KE", { timeZone: "Africa/Nairobi" })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function Stat({ label, value, href, warn }: { label: string; value: number; href: string; warn?: boolean }) {
  return (
    <Link href={href} className="block rounded-lg border border-stone-200 bg-white p-5 shadow-xs hover:border-stone-300">
      <p className="text-sm text-stone-600">{label}</p>
      <p className={`mt-1 text-3xl font-semibold tabular-nums ${warn ? "text-amber-700" : ""}`}>{value}</p>
    </Link>
  );
}
