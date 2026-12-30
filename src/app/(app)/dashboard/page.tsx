import { Activity, AlarmClock, Paperclip, BadgeCheck, Bell, CalendarClock, CheckCircle2, Circle, ClipboardCheck, ClipboardList, FileChartColumn, FileStack, type LucideIcon } from "lucide-react";
import { db } from "@/db";
import { listActivity } from "@/lib/activity";
import { ActivityList } from "@/components/activity-list";
import { bucket, byDeadline } from "@/lib/dashboard-tasks";
import { QuickActions } from "./quick-actions";
import { TaskList, type DashboardTask } from "./task-list";
import { UrgentActions, type UrgentAction } from "./urgent-actions";
import type { Metadata } from "next";
import Link from "next/link";
import { Countdown } from "@/components/countdown";
import { buttonClass, cx, StatusBadge } from "@/components/ui";
import { activitiesWithAutomatedDecisionIssues, automatedDecisionTodo } from "@/lib/automated-decision";
import { activitiesWithDirectMarketingIssues, directMarketingTodo } from "@/lib/direct-marketing";
import { activitiesWithChildrenDataIssues, childrenDataTodo } from "@/lib/children-data";
import { activitiesWithDataLocalisationIssues, dataLocalisationTodo, processorsByActivity } from "@/lib/data-localisation";
import { activitiesWithIndirectCollectionIssues, indirectCollectionTodo } from "@/lib/indirect-collection";
import { activitiesWithSensitiveDataIssues, sensitiveDataTodo } from "@/lib/sensitive-data";
import { breachStatus, notificationDeadline, NOTIFY_WHOM, outstandingTasks } from "@/lib/breach";
import { awaitsResponse, complaintStatus, daysToAct, kindInfo as complaintKindInfo } from "@/lib/complaint";
import { activitiesWithoutConsent, consentStatus } from "@/lib/consent";
import { addDays, daysBetween, formatDate, formatDateTime, todayInKenya } from "@/lib/dates";
import { disposalStatus, latestRoundByActivity } from "@/lib/disposal";
import { ODPC_FEES, REGISTRATION_ROLES, formatKsh, type OrgSize, type RegistrationRole } from "@/lib/dpa";
import { dpiaStatus } from "@/lib/dpia";
import { dpoIssues, dpoTodo } from "@/lib/dpo";
import { activitiesWithoutAssessment, liaStatus, stillReliedOn } from "@/lib/lia";
import { daysToNotify, roleLabel } from "@/lib/particulars";
import { policyStatus } from "@/lib/policy";
import { processorStatus } from "@/lib/processor";
import { activitiesWithoutTransfer, transferGaps, transferStatus } from "@/lib/transfer";
import {
  listActivities,
  listBreaches,
  listComplaints,
  listDpias,
  listConsentRecords,
  listInterestAssessments,
  listParticularChanges,
  listTransfers,
  listDisposals,
  listPolicies,
  listProcessorLinks,
  listProcessors,
  listRegistrations,
  listSubjectRequests,
  listTrainingSessions,
  recentReminders,
} from "@/lib/queries";
import { daysUntilExpiry, registrationStatus, STATUS_SEVERITY, REMINDER_THRESHOLDS } from "@/lib/registration";
import { dpiaRecommended } from "@/lib/ropa";
import { retentionRoundsDue } from "@/lib/retention";
import { requireOrgContext } from "@/lib/session";
import { daysToRespond, isOpen, kindInfo, requestStatus } from "@/lib/subject-request";
import { refreshedIds, trainingStatus } from "@/lib/training";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { org } = await requireOrgContext();
  const now = new Date();
  const today = todayInKenya(now);
  const [regs, changes, activities, reminders, breaches, dpias, requests, processors, training, consents, complaints, disposals, policies, assessments, transfers, processorLinks, history] = await Promise.all([
    listRegistrations(org.id),
    listParticularChanges(org.id),
    listActivities(org.id),
    recentReminders(org.id),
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
    listActivity(db, org.id, { limit: 4 }),
  ]);
  const urgentBreaches = breaches
    .map((b) => ({ ...b, status: breachStatus(b, now), deadline: notificationDeadline(b) }))
    .filter((b) => b.status === "open" || b.status === "overdue")
    .sort((a, b) => a.deadline.getTime() - b.deadline.getTime());

  const regRows = regs
    .map((r) => ({ ...r, status: registrationStatus(r, today), daysLeft: daysUntilExpiry(r, today) }))
    .sort((a, b) => STATUS_SEVERITY[b.status] - STATUS_SEVERITY[a.status]);
  const assessed = new Set(dpias.map((d) => d.dpia.activityId));
  const needsDpia = activities.filter((a) => dpiaRecommended(a) && !assessed.has(a.id));
  const sensitive = activities.filter((a) => a.sensitiveCategories.length > 0);
  const crossBorder = activities.filter((a) => a.crossBorder);

  const todos: DashboardTask[] = [];
  const urgent: UrgentAction[] = urgentBreaches.map((b) => ({
    key: b.id, kind: "breach", href: `/breaches/${b.id}`, title: b.title, action: "Open breach", overdue: b.status === "overdue",
    detail: `Tell ${NOTIFY_WHOM[b.role as RegistrationRole]} by ${formatDateTime(b.deadline)}`,
    timing: <Countdown deadline={b.deadline.toISOString()} now={now.toISOString()} />,
  }));
  // Other work with a deadline in law: overdue, or due within 3 days.
  const legal: (Omit<UrgentAction, "timing" | "overdue"> & { days: number })[] = [];
  const due = (date: string | null) => date ? daysBetween(today, date) : undefined;
  for (const b of breaches) {
    const running = urgentBreaches.find((u) => u.id === b.id);
    for (const task of outstandingTasks(b)) {
      const dated = running && task.startsWith("Notify");
      const overdue = dated && running.status === "overdue";
      const days = dated ? daysBetween(today, todayInKenya(running.deadline)) : undefined;
      // The deadline is an hour, so it can pass earlier on the same day.
      todos.push({ text: `${task}: ${b.title}`, href: `/breaches/${b.id}`, overdue, days: overdue ? Math.min(days!, -1) : days });
    }
  }
  const openRequests = requests
    .filter((r) => isOpen(requestStatus(r, today)))
    .map((r) => ({ ...r, daysLeft: daysToRespond(r, today) }))
    .sort((a, b) => a.daysLeft - b.daysLeft);
  for (const r of openRequests) {
    todos.push({
      text: `Respond to the ${kindInfo(r.kind).short} from ${r.requesterName}`,
      days: r.daysLeft, href: `/requests/${r.id}`,
    });
    legal.push({ key: r.id, kind: "request", href: `/requests/${r.id}`, title: `Respond to ${r.requesterName}`, detail: `Data subject request: ${kindInfo(r.kind).short}`, days: r.daysLeft, action: "Open request" });
  }
  const openComplaints = complaints
    .filter((c) => awaitsResponse(complaintStatus(c, today)))
    .map((c) => ({ ...c, daysLeft: daysToAct(c, today) }))
    .sort((a, b) => a.daysLeft - b.daysLeft);
  for (const c of openComplaints) {
    const info = complaintKindInfo(c.kind);
    todos.push({ text: `${info.todo} the ODPC ${info.short}`, days: c.daysLeft, href: `/complaints/${c.id}` });
    legal.push({ key: c.id, kind: "complaint", href: `/complaints/${c.id}`, title: `${info.todo} the ODPC ${info.short}`, detail: `Due ${formatDate(c.dueOn)}`, days: c.daysLeft, action: info.short === "complaint" ? "Open complaint" : "Open notice" });
  }
  const unnotified = changes
    .filter((c) => !c.notifiedOn)
    .map((c) => ({ ...c, daysLeft: daysToNotify(c, today) }))
    .sort((a, b) => a.daysLeft - b.daysLeft);
  for (const c of unnotified) {
    todos.push({ text: `Tell the ODPC about the change to ${roleLabel(c.role)}`, days: c.daysLeft, href: `/registrations/changes/${c.id}` });
    legal.push({ key: c.id, kind: "registration", href: `/registrations/changes/${c.id}`, title: "Tell the ODPC about a change", detail: `Changed: ${roleLabel(c.role)}`, days: c.daysLeft, action: "Open change" });
  }
  for (const r of regRows) {
    const role = REGISTRATION_ROLES[r.role as RegistrationRole].toLowerCase();
    if (r.status === "expired" || r.status === "expiring_soon" || r.status === "renewal_due")
      todos.push({ text: `Renew your ${role} registration`, days: r.daysLeft ?? undefined, href: `/registrations/${r.id}` });
    if (r.status !== "applied" && r.daysLeft !== null)
      legal.push({ key: r.id, kind: "registration", href: `/registrations/${r.id}`, title: `Renew your ${role} registration`, detail: `${r.daysLeft < 0 ? "Expired" : "Expires"} ${formatDate(r.expiresOn)}`, days: r.daysLeft, action: "Renew" });
    if (r.status === "not_started") todos.push({ text: `Apply for your ${role} registration`, href: `/registrations/${r.id}` });
  }
  if (needsDpia.length > 0)
    todos.push({ text: `Start a DPIA for ${needsDpia.length} ${needsDpia.length === 1 ? "activity" : "activities"} flagged as high risk`, href: "/dpia" });
  for (const { dpia } of dpias) {
    const status = dpiaStatus(dpia, today);
    if (status === "draft") todos.push({ text: `Finish and approve the DPIA: ${dpia.title}`, href: `/dpia/${dpia.id}` });
    else if (status === "review_due") todos.push({ days: due(dpia.reviewOn), text: `Review the DPIA: ${dpia.title}`, href: `/dpia/${dpia.id}` });
  }
  for (const { activity, issues } of activitiesWithAutomatedDecisionIssues(activities)) {
    todos.push({ text: automatedDecisionTodo(activity, issues), href: `/ropa/${activity.id}` });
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
  const processorsOf = processorsByActivity(processors, processorLinks);
  for (const { activity, issues } of activitiesWithDataLocalisationIssues(activities, (a) => processorsOf(a.id))) {
    todos.push({ text: dataLocalisationTodo(activity, issues), href: `/ropa/${activity.id}` });
  }
  for (const a of activitiesWithoutConsent(activities, consents)) {
    todos.push({ text: `Record how you get consent for ${a.name}`, href: `/consents/new?activity=${a.id}` });
  }
  for (const c of consents) {
    const status = consentStatus(c, today);
    if (status === "incomplete") todos.push({ text: `Complete the consent record: ${c.name}`, href: `/consents/${c.id}` });
    else if (status === "review_due") todos.push({ days: due(c.reviewOn), text: `Review the consent wording: ${c.name}`, href: `/consents/${c.id}` });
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
    else if (status === "review_due") todos.push({ days: due(l.reviewOn), text: `Review the legitimate interest assessment: ${l.name}`, href: `/lia/${l.id}` });
  }
  const uncontracted = processors.filter((p) => processorStatus(p, today) === "no_contract");
  if (uncontracted.length === 1) {
    todos.push({ text: `Sign a written contract with your processor ${uncontracted[0].name}`, href: `/processors/${uncontracted[0].id}` });
  } else if (uncontracted.length > 1) {
    todos.push({ text: `Sign written contracts with ${uncontracted.length} processors that don't have one`, href: "/processors" });
  }
  for (const p of processors) {
    if (processorStatus(p, today) === "review_due") todos.push({ days: due(p.contractReviewOn), text: `Review your contract with ${p.name}`, href: `/processors/${p.id}` });
  }
  for (const a of activitiesWithoutTransfer(activities, transfers)) {
    todos.push({ text: `Record what the transfer outside Kenya relies on for ${a.name}`, href: `/transfers/new?activity=${a.id}` });
  }
  for (const t of transfers) {
    const status = transferStatus(t, today);
    const gaps = transferGaps(t, activities.find((a) => a.id === t.activityId) ?? null);
    if (status === "incomplete" || gaps.length > 0) todos.push({ text: `Finish the record of the transfer to ${t.recipient}`, href: `/transfers/${t.id}` });
    else if (status === "review_due") todos.push({ days: due(t.reviewOn), text: `Review the transfer to ${t.recipient}`, href: `/transfers/${t.id}` });
  }
  const roundsDue = retentionRoundsDue(activities, disposals, today);
  // Where retention periods already name the rounds that are due, they say it more precisely.
  if (activities.length > 0 && disposals.length === 0 && roundsDue.length === 0) {
    todos.push({ text: "Check for personal data past its retention period, and record what you dispose of", href: "/disposals" });
  }
  for (const { activity, on } of roundsDue) {
    todos.push({
      text: `Go through ${activity.name} for data past its retention period`,
      days: due(on), href: `/disposals/new?activity=${activity.id}`,
    });
  }
  const lastRound = latestRoundByActivity(disposals);
  for (const d of disposals) {
    if (disposalStatus(d, lastRound, today) === "next_due") {
      todos.push({ days: due(d.nextOn), text: `Review data due for disposal`, href: `/disposals/${d.id}` });
    }
  }
  if (training.length === 0) todos.push({ text: "Record the data protection training your staff have had", href: "/training" });
  const refreshed = refreshedIds(training);
  for (const s of training) {
    if (trainingStatus(s, refreshed, today) === "refresher_due") {
      todos.push({ days: due(s.refresherOn), text: `Hold the refresher for ${s.title}`, href: `/training/${s.id}` });
    }
  }
  if (policies.length === 0) todos.push({ text: "Record your data protection policy and who approved it", href: "/policies" });
  for (const p of policies) {
    const status = policyStatus(p, today);
    if (status === "draft") todos.push({ text: `Get your policy approved: ${p.title}`, href: `/policies/${p.id}` });
    else if (status === "review_due") todos.push({ days: due(p.reviewOn), text: `Review your policy: ${p.title}`, href: `/policies/${p.id}` });
  }
  for (const issue of dpoIssues(org)) todos.push({ text: dpoTodo(issue), href: "/settings#dpo" });

  todos.sort(byDeadline);
  const pressing = legal.filter(({ days }) => days < 3).sort((a, b) => a.days - b.days);
  // Every open breach is shown. Anything else fills the space left, and the rest stays in the task list.
  const room = Math.max(1, 3 - urgent.length);
  for (const { days, ...item } of pressing.slice(0, room))
    urgent.push({ ...item, overdue: days < 0, timing: days === 0 ? "Due today" : dayCount(days) + (days < 0 ? " overdue" : " left") });
  const overdue = todos.filter(t => bucket(t) === "Overdue").length;
  const soon = todos.filter(t => bucket(t) === "Next 7 days").length;
  const expired = regRows.filter(r => r.status === "expired").length;
  const renewing = regRows.filter(r => r.status === "renewal_due" || r.status === "expiring_soon").length;
  const nextReminder = regRows.flatMap(r => {
    const { daysLeft, expiresOn } = r;
    if (!expiresOn || daysLeft === null || r.status === "applied") return [];
    const threshold = REMINDER_THRESHOLDS.find(n => n < daysLeft);
    return threshold === undefined ? [] : [{ role: r.role, date: addDays(expiresOn, -threshold) }];
  }).sort((a, b) => a.date.localeCompare(b.date))[0];
  const checklist = [
    { label: "Processing recorded", done: activities.length > 0, href: "/ropa" },
    { label: "Staff training recorded", done: training.length > 0, href: "/training" },
    { label: "Policy approved", done: policies.some(p => p.approvedOn), href: "/policies" },
    { label: "Data protection officer details complete", done: dpoIssues(org).length === 0, href: "/settings#dpo" },
    ...(activities.some(a => dpiaRecommended(a)) ? [{ label: "High-risk processing assessed", done: !needsDpia.length, href: "/dpia" }] : []),
  ];
  const completed = checklist.filter(item => item.done).length;

  return (
    <div className="space-y-5 text-stone-900">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 wrap-anywhere">
          <h1 className="text-2xl font-bold tracking-tight text-brand-900 sm:text-3xl">Dashboard</h1>
          <p className="mt-1 text-sm text-stone-600">{org.name} &middot; {formatDate(today)}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 max-sm:w-full">
          <Link href="/report" className={buttonClass.secondary + " min-h-11"}><FileChartColumn size={17} aria-hidden />View report</Link>
          <QuickActions />
        </div>
      </header>

      <UrgentActions items={urgent} more={Math.max(0, pressing.length - room)} />

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-stone-200 bg-stone-200 md:grid-cols-4">
        <Stat icon={ClipboardList} label="Open tasks" value={todos.length} href="/dashboard#tasks" note={todos.length ? "See all tasks" : "You're up to date"} />
        <Stat icon={AlarmClock} label="Overdue" value={overdue} href="/dashboard?tasks=overdue#tasks" note={overdue ? "See overdue tasks" : "Nothing overdue"} warn={overdue > 0} />
        <Stat icon={CalendarClock} label="Next 7 days" value={soon} href="/dashboard?tasks=soon#tasks" note="Including today" />
        <Stat icon={BadgeCheck} label="Registrations" value={regs.length} href="#registration" note={regs.length ? expired ? expired + " expired" : renewing ? renewing + " due for renewal" : "See status" : "None recorded"} warnNote={expired > 0} />
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[1.45fr_1fr] xl:grid-rows-[auto_1fr]">
        <TaskList tasks={todos} today={today} />
        <div className="min-w-0 space-y-5 xl:col-start-2 xl:row-span-2 xl:row-start-1">
          <section id="registration" className={panel + " scroll-mt-4"}>
            <div className={row}><h2 className={heading}><BadgeCheck size={19} />ODPC registration</h2>
              <Link className={panelLink} href="/registrations">Manage</Link>
            </div>
            {!regs.length && <p className="my-4 text-sm leading-6 text-stone-600">No certificates tracked yet. <Link className="font-semibold text-brand-700 underline" href="/registrations/new">Add a certificate or application</Link></p>}
            <ol className="divide-y divide-stone-100">
              {regRows.map(r => (
                <li key={r.id} className="py-3">
                  <Link href={"/registrations/" + r.id} className={row + " min-h-11 text-sm font-semibold hover:underline pointer-fine:min-h-7"}>
                    {REGISTRATION_ROLES[r.role as RegistrationRole]}<StatusBadge status={r.status} />
                  </Link>
                  <p className="text-sm text-stone-600">
                    {r.status === "applied" ? "Applied " + formatDate(r.appliedOn) :
                      r.expiresOn ? (r.status === "expired" ? "Expired " : "Expires ") + formatDate(r.expiresOn) : "Application not recorded"}
                  </p>
                  {r.expiresOn && r.issuedOn && r.status !== "applied" && r.daysLeft !== null && (
                    <div className="mt-2">
                      <div className="h-1.5 overflow-hidden rounded-full bg-stone-100" aria-hidden>
                        <div className={cx("h-full rounded-full", r.daysLeft < 0 ? "bg-red-600" : r.daysLeft <= 30 ? "bg-amber-500" : "bg-brand-600")}
                          style={{ width: Math.min(100, Math.max(0, 100 * daysBetween(r.issuedOn, today) / Math.max(1, daysBetween(r.issuedOn, r.expiresOn)))) + "%" }} />
                      </div>
                      <div className="mt-2 flex flex-wrap justify-between gap-1 text-xs text-stone-600"><span>Issued {formatDate(r.issuedOn)}</span>
                        <span>{r.daysLeft === 0 ? "Due today" : dayCount(r.daysLeft) + (r.daysLeft < 0 ? " overdue" : " left")}</span>
                      </div>
                    </div>
                  )}
                  <Link href={`/registrations/${r.id}#certificates`} className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline pointer-fine:min-h-7">
                    <Paperclip size={15} /> Certificate files
                  </Link>
                </li>
              ))}
            </ol>
            {regs.length > 0 && <p className="pb-4 text-xs text-stone-600">Estimated renewal fee: {formatKsh(ODPC_FEES[org.size as OrgSize].renewal)}</p>}
            <div className={row + " border-t border-stone-100 pt-3 text-sm"}>
              <Link href="/settings" className="flex min-h-11 items-center gap-2 font-semibold text-brand-700 hover:underline pointer-fine:min-h-7"><Bell size={16} />Reminder settings</Link>
            </div>
            {nextReminder && (
              <p className="mt-2 text-xs leading-5 text-stone-600">
                Next reminder: {REGISTRATION_ROLES[nextReminder.role as RegistrationRole].toLowerCase()}, {formatDate(nextReminder.date)}
              </p>
            )}
            {reminders.length > 0 && (
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-stone-600">Recent reminder emails</summary>
                {reminders.map(r => <p className="mt-3" key={r.id}>{REGISTRATION_ROLES[r.role as RegistrationRole]} · {formatDateTime(r.sentAt)} · {r.recipients.join(", ")}</p>)}
              </details>
            )}
          </section>
          <section className={panel}>
            <div className={row}><h2 className={heading}><ClipboardCheck size={19} aria-hidden />Records checklist</h2><span className="text-sm font-semibold text-brand-700">{completed} of {checklist.length} done</span></div>
            <div className="my-4 flex gap-1" aria-hidden>
              {checklist.map((item, i) => <span key={item.href} className={cx("h-1.5 flex-1 rounded-full", i < completed ? "bg-brand-600" : "bg-stone-100")} />)}
            </div>
            <Link href="/ropa" className="mb-2 flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-700 hover:underline">
              <FileStack size={17} aria-hidden className="shrink-0" />{activities.length} processing {activities.length === 1 ? "record" : "records"}
            </Link>
            {checklist.map(({ href, done, label }) => (
              <Link key={href} href={href} className="flex min-h-11 items-center gap-3 text-sm hover:underline">
                {done ? <CheckCircle2 size={18} aria-label="Complete" className="shrink-0 text-brand-600" /> : <Circle size={18} aria-label="Outstanding" className="shrink-0 text-stone-400" />}
                {label}
              </Link>
            ))}
            <div className="mt-2 flex flex-wrap gap-x-5 border-t border-stone-100 pt-2 text-sm font-semibold text-brand-700 *:inline-flex *:min-h-11 *:items-center *:hover:underline pointer-fine:*:min-h-9">
              <Link href="/ropa?filter=sensitive">{sensitive.length} with sensitive data</Link>
              <Link href="/ropa?filter=cross-border">{crossBorder.length} sent outside Kenya</Link>
            </div>
          </section>
        </div>
        <section className={panel}>
          <div className={row}><h2 className={heading}><Activity size={19} aria-hidden />Recent activity</h2><Link className={panelLink} href="/activity">See all</Link></div>
          {history.rows.length ? <ActivityList rows={history.rows} /> : <p className="mt-4 text-sm text-stone-600">Changes made by your team will appear here.</p>}
        </section>
      </div>
    </div>
  );
}

const row = "flex flex-wrap items-center justify-between gap-2";
const heading = "flex items-center gap-2 text-base font-bold [&_svg]:text-brand-700";
const panel = "min-w-0 rounded-xl border border-stone-200 bg-white p-4 wrap-anywhere sm:p-5";
const panelLink = buttonClass.link + " inline-flex min-h-11 items-center pointer-fine:min-h-7";
const dayCount = (days: number) => Math.abs(days) + (Math.abs(days) === 1 ? " day" : " days");

function Stat({ icon: Icon, label, value, href, note, warn, warnNote = warn }: {
  icon: LucideIcon; label: string; value: number; href: string; note: string; warn?: boolean; warnNote?: boolean;
}) {
  return (
    <Link href={href} className="bg-white px-4 py-3 hover:bg-brand-50 focus-visible:-outline-offset-2 sm:p-5">
      <span className="flex items-center gap-2 text-sm font-semibold text-stone-600">
        <Icon size={17} className="shrink-0 text-brand-700" aria-hidden />{label}
      </span>
      <span className={cx("mt-1 block text-2xl font-bold tabular-nums sm:text-3xl", warn ? "text-red-700" : "text-brand-900")}>{value}</span>
      <span className={cx("mt-0.5 block text-xs font-medium", warnNote ? "text-red-700" : "text-stone-600")}>{note}</span>
    </Link>
  );
}
