import type { Metadata } from "next";
import { Search } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { buttonClass, EmptyState, FormMessage, PageHeader, Pill } from "@/components/ui";
import { db } from "@/db";
import type { ActivityArea } from "@/db/schema";
import { ACTIVITY_AREAS, listActivity, subjectLinks, type ActivityRow } from "@/lib/activity";
import { addDays, formatDate, isIsoDate, todayInKenya, toKenyaDateTimeLocal } from "@/lib/dates";
import { requireOrgContext } from "@/lib/session";
import { isUuid } from "@/lib/uuid";

export const metadata: Metadata = { title: "Activity" };

const inputClass = "min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm focus:outline-brand-700";

export default async function ActivityPage({ searchParams }: PageProps<"/activity">) {
  const { org } = await requireOrgContext();
  const params = await searchParams;
  const text = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value.trim() : "";
  };
  const search = text("q").slice(0, 200);
  const area = Object.hasOwn(ACTIVITY_AREAS, text("area")) ? (text("area") as ActivityArea) : undefined;
  const from = isIsoDate(text("from")) ? text("from") : "";
  const to = isIsoDate(text("to")) ? text("to") : "";
  const before = isUuid(text("before")) ? text("before") : undefined;
  const filters = Object.entries({ q: search, area, from, to }).filter((entry): entry is [string, string] => Boolean(entry[1]));
  const filtered = filters.length > 0;
  const backwards = Boolean(from && to && from > to);

  const { rows, more } = await listActivity(db, org.id, { area, search, from, to, before });
  const links = await subjectLinks(db, org.id, rows);

  const today = todayInKenya();
  const days: { date: string; rows: ActivityRow[] }[] = [];
  for (const row of rows) {
    const date = todayInKenya(row.createdAt);
    const last = days.at(-1);
    if (last?.date === date) last.rows.push(row);
    else days.push({ date, rows: [row] });
  }
  const href = (cursor?: string) => {
    const query = new URLSearchParams(filters);
    if (cursor) query.set("before", cursor);
    return query.size > 0 ? `/activity?${query}` : "/activity";
  };

  return (
    <>
      <PageHeader title="Activity" description="See who changed what and when. Kinga keeps this history for as long as you keep the organisation." />

      <Form
        key={href()}
        action="/activity"
        role="search"
        aria-label="Filter activity"
        className="mb-6 grid grid-cols-2 items-end gap-3 rounded-xl border border-stone-200 bg-white p-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_1fr_1fr_auto]"
      >
        <label className="col-span-2 text-xs font-medium text-stone-700 lg:col-span-1">
          Person or change
          <span className="relative mt-1.5 block">
            <Search size={17} className="absolute top-3.5 left-3 text-stone-500" aria-hidden />
            <input type="search" name="q" defaultValue={search} maxLength={200} placeholder="Search activity" className={`${inputClass} pl-10`} />
          </span>
        </label>
        <label className="col-span-2 text-xs font-medium text-stone-700 lg:col-span-1">
          Area
          <select name="area" defaultValue={area ?? ""} className={`${inputClass} mt-1.5`}>
            <option value="">All areas</option>
            {Object.entries(ACTIVITY_AREAS).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </label>
        <label className="min-w-0 text-xs font-medium text-stone-700">
          From
          <input type="date" name="from" defaultValue={from} max={today} className={`${inputClass} mt-1.5`} />
        </label>
        <label className="min-w-0 text-xs font-medium text-stone-700">
          To
          <input type="date" name="to" defaultValue={to} max={today} className={`${inputClass} mt-1.5`} />
        </label>
        <div className="col-span-2 flex gap-2 lg:col-span-1">
          <button type="submit" className={`${buttonClass.primary} min-h-11 flex-1`}>Apply</button>
          {filtered && <Link href="/activity" className={`${buttonClass.secondary} min-h-11`}>Clear</Link>}
        </div>
      </Form>

      {backwards ? (
        <FormMessage message="The From date is after the To date. Swap them to see activity." />
      ) : rows.length === 0 ? (
        <EmptyState title={before ? "No older activity" : filtered ? "No matching activity" : "No activity yet"}>
          {before
            ? "You've reached the start of this history."
            : filtered
            ? "Try another search, or clear the filters."
            : "Changes your team makes to records, members or settings will appear here."}
        </EmptyState>
      ) : (
        <div className="space-y-6">
          {days.map((day) => (
            <section key={day.date} aria-labelledby={`day-${day.date}`}>
              <h2 id={`day-${day.date}`} className="mb-2 text-sm font-semibold text-stone-700">
                {day.date === today ? "Today" : day.date === addDays(today, -1) ? "Yesterday" : formatDate(day.date)}
              </h2>
              <ol className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">
                {day.rows.map((row) => (
                  <li key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm sm:flex-nowrap sm:px-5">
                    <time dateTime={row.createdAt.toISOString()} className="w-12 shrink-0 text-xs text-stone-600 tabular-nums">
                      {toKenyaDateTimeLocal(row.createdAt).slice(11)}
                    </time>
                    <p className="order-last w-full min-w-0 wrap-anywhere sm:order-none sm:w-auto sm:flex-1">
                      <span className="font-semibold">{row.actorName || "Someone"}</span> {row.summary}.
                    </p>
                    <Pill>{ACTIVITY_AREAS[row.area]}</Pill>
                    <span className="ml-auto flex min-h-11 w-10 shrink-0 items-center justify-end sm:ml-0">
                      {links.has(row.id) && (
                        <Link href={links.get(row.id)!} aria-label={`View the record ${row.actorName || "someone"} ${row.summary}`}
                          className="inline-flex min-h-11 items-center font-medium text-brand-700 hover:underline">
                          View
                        </Link>
                      )}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}

      {!backwards && (more || before) && (
        <nav aria-label="Activity pages" className="mt-6 flex gap-3">
          {before && <Link href={href()} className={`${buttonClass.secondary} min-h-11`}>Newest</Link>}
          {more && <Link href={href(rows[rows.length - 1].id)} className={`${buttonClass.secondary} min-h-11`}>Older activity</Link>}
        </nav>
      )}
    </>
  );
}
