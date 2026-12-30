"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, ListChecks, X } from "lucide-react";
import { cx } from "@/components/ui";
import { bucket, filters, taskFilter, taskHref, type Filter, type Task } from "@/lib/dashboard-tasks";
import { addDays, formatDate } from "@/lib/dates";

const areas: Record<string, string> = {
  ropa: "Processing records", dpia: "Impact assessments", registrations: "ODPC registration",
  requests: "Data subject requests", complaints: "ODPC complaints", breaches: "Data breaches",
  training: "Staff training", policies: "Policies", settings: "Organisation", disposals: "Data disposal",
  processors: "Processors", transfers: "Transfers outside Kenya", consents: "Consent records", lia: "Legitimate interests",
};
const areaOf = ({ href }: Task) => href.split(/[/?#]/)[1];
const areaName = (area: string) => areas[area] ?? "Other records";
const SHOWN = 6;

const empty: Record<Filter, string> = {
  All: "No open tasks. You're up to date.",
  Overdue: "Nothing is overdue.",
  "Next 7 days": "Nothing is due in the next 7 days.",
  Later: "Nothing is due later.",
  "No date": "Every task has a date.",
};

/** `overdue` marks a deadline that passed earlier today, which `days` alone can't show. */
export type DashboardTask = Task & { overdue?: boolean };

/** The filters live in the URL, so they survive opening a task and coming back. */
export function TaskList({ tasks, today }: { tasks: DashboardTask[]; today: string }) {
  const params = useSearchParams();
  const path = usePathname();
  const [expandedView, setExpandedView] = useState<string>();

  const filter = taskFilter(params.get("tasks") ?? undefined);
  const asked = params.get("area");
  const area = asked && tasks.some(t => areaOf(t) === asked) ? asked : "";
  const view = filter + area;
  const expanded = expandedView === view;

  const inArea = area ? tasks.filter(t => areaOf(t) === area) : tasks;
  const inView = (label: Filter) => label === "All" ? inArea : inArea.filter(t => bucket(t) === label);
  const visible = inView(filter);
  const areaKeys = [...new Set(tasks.map(areaOf))].sort((a, b) => areaName(a).localeCompare(areaName(b)));

  function show(nextFilter: Filter, nextArea: string) {
    const next = new URL(taskHref(nextFilter), window.location.origin);
    if (nextArea) next.searchParams.set("area", nextArea);
    // All tasks are already on the page, so change the URL without asking the server again.
    window.history.replaceState(null, "", path + next.search);
  }

  return (
    <section id="tasks" aria-labelledby="tasks-heading" className="min-w-0 scroll-mt-4 rounded-xl border border-stone-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pt-4 sm:px-5">
        <h2 id="tasks-heading" className="flex items-center gap-2 text-base font-bold">
          <ListChecks size={19} aria-hidden className="text-brand-700" />Your tasks
        </h2>
        {tasks.length > 0 && (
          <select aria-label="Show tasks about" value={area} onChange={e => show(filter, e.target.value)}
            className="min-h-11 max-w-48 min-w-0 cursor-pointer rounded-md border border-stone-300 bg-white px-2 text-sm pointer-fine:min-h-9">
            <option value="">All areas</option>
            {areaKeys.map(key => <option key={key} value={key}>{areaName(key)}</option>)}
          </select>
        )}
      </div>
      {tasks.length > 0 && (
        <div role="group" aria-label="Show tasks by due date" className="flex flex-wrap gap-2 px-4 pt-3 pb-4 sm:px-5">
          {filters.map(label => (
            <button key={label} type="button" aria-pressed={filter === label} onClick={() => show(label, area)}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-stone-200 px-3 text-[13px] font-semibold whitespace-nowrap text-stone-700 hover:bg-stone-50 aria-pressed:border-brand-700 aria-pressed:bg-brand-700 aria-pressed:text-white pointer-fine:min-h-9">
              {label}<span className="font-medium tabular-nums opacity-80">{inView(label).length}</span>
            </button>
          ))}
        </div>
      )}
      <p role="status" className="sr-only">{visible.length} {visible.length === 1 ? "task" : "tasks"} shown</p>
      {visible.length > 0 ? (
        <ol className="divide-y divide-stone-100 border-t border-stone-100">
          {visible.slice(0, expanded ? undefined : SHOWN).map((task, i) => (
            <li key={task.href + i}>
              <Link href={task.href} className="group flex min-h-14 items-center gap-3 px-4 py-3 text-sm hover:bg-stone-50 sm:px-5">
                <span className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <span className="min-w-0 leading-5 font-medium wrap-anywhere">
                    {task.text}
                    <span className="mt-0.5 block text-xs font-normal text-stone-600">{areaName(areaOf(task))}</span>
                  </span>
                  {task.days !== undefined && <DueDate days={task.days} overdue={task.overdue} today={today} />}
                </span>
                <ChevronRight size={16} aria-hidden className="shrink-0 text-stone-400 group-hover:text-brand-700" />
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <div className="flex flex-col items-center gap-2 border-t border-stone-100 px-5 py-10 text-center text-sm">
          <CheckCircle2 size={26} aria-hidden className="text-brand-600" />
          <p className="font-medium">{empty[filter]}</p>
          {area && <p className="text-stone-600">Showing {areaName(area)} only.</p>}
          {(filter !== "All" || area) && (
            <button type="button" onClick={() => show("All", "")} className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 font-semibold text-brand-700 hover:underline">
              <X size={15} aria-hidden />Clear filters
            </button>
          )}
        </div>
      )}
      {visible.length > SHOWN && (
        <button type="button" aria-expanded={expanded} onClick={() => setExpandedView(expanded ? undefined : view)}
          className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-b-xl border-t border-stone-100 text-sm font-semibold text-brand-700 hover:bg-stone-50">
          {expanded ? "Show fewer" : `Show all ${visible.length} tasks`}<ChevronDown size={16} aria-hidden className={cx(expanded && "rotate-180")} />
        </button>
      )}
    </section>
  );
}

function DueDate({ days, overdue, today }: { days: number; overdue?: boolean; today: string }) {
  const date = addDays(today, days);
  const late = overdue || days < 0;
  return (
    <time dateTime={date} title={formatDate(date)}
      className={cx("shrink-0 self-start rounded-md px-2 py-1 text-xs font-semibold whitespace-nowrap tabular-nums sm:self-center",
        late ? "bg-red-50 text-red-800" : days < 7 ? "bg-amber-50 text-amber-900" : "bg-stone-100 text-stone-700")}>
      {dueText(days, overdue, date)}
    </time>
  );
}

function dueText(days: number, overdue: boolean | undefined, date: string) {
  if (overdue && days >= -1) return "Overdue";
  if (days < 0) return `${-days} ${days === -1 ? "day" : "days"} overdue`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return days < 7 ? `Due in ${days} days` : `Due ${formatDate(date)}`;
}
