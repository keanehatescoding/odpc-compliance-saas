"use client";

import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { useState, type ReactNode } from "react";

type Case = {
  href: string;
  title: string;
  subtitle: string;
  received: string;
  badge: ReactNode;
  deadline: string;
  remaining?: ReactNode;
  overdue: boolean;
  pending: boolean;
};

export function ResponseList({ rows, otherLabel = "No notification due", heading, receivedLabel = "Received", placeholder, pendingLabel = "Awaiting response" }: {
  rows: Case[];
  otherLabel?: string;
  heading: string;
  receivedLabel?: string;
  placeholder: string;
  pendingLabel?: string;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const term = query.trim().toLowerCase();
  const matches = rows.filter(row => [row.title, row.subtitle].some(value => value.toLowerCase().includes(term)));
  const views = [
    { label: "All", items: matches },
    { label: pendingLabel, items: matches.filter(row => row.pending) },
    { label: "Overdue", items: matches.filter(row => row.overdue) },
    { label: otherLabel, items: matches.filter(row => !row.pending) },
  ];
  const visible = views.find(view => view.label === filter)?.items ?? matches;
  const columns = "md:grid md:grid-cols-[minmax(0,1.7fr)_1fr_1fr_1fr_1rem] md:items-center md:gap-4";
  return (
    <section aria-label={heading + " records"}>
      <div className="mb-4 flex flex-wrap-reverse items-center justify-between gap-3">
        <div role="group" aria-label="Filter records" className="grid w-full grid-cols-2 gap-1 sm:flex sm:w-auto sm:flex-wrap">
          {views.map(({ label, items }) => (
            <button type="button" key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}
              className="min-h-11 cursor-pointer rounded-lg px-1 text-xs sm:px-3 sm:text-sm font-semibold text-stone-600 hover:bg-stone-100 aria-pressed:bg-brand-100 aria-pressed:text-brand-900">
              {label} <span className="ml-1 text-xs tabular-nums">{items.length}</span>
            </button>
          ))}
        </div>
        <label className="relative w-full sm:max-w-xs">
          <Search size={17} className="absolute top-3.5 left-3 text-stone-500" aria-hidden />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} aria-label={placeholder}
            placeholder={placeholder} className="min-h-11 w-full rounded-lg border border-stone-200 bg-white pr-3 pl-10 text-sm focus:outline-brand-700" />
        </label>
      </div>
      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
        <div aria-hidden className={"hidden border-b border-stone-200 bg-stone-50 px-5 py-3 text-xs font-semibold text-stone-600 " + columns}>
          <span>{heading}</span><span>{receivedLabel}</span><span>Status</span><span>Timeline</span>
        </div>
        <ul className="divide-y divide-stone-200">
          {visible.map(row => (
            <li key={row.href}>
              <Link href={row.href} className={"group relative block px-4 py-5 text-sm wrap-anywhere hover:bg-brand-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-700 md:px-5 " + columns}>
                <div className="pr-6 md:pr-0">
                  <p className="font-bold text-brand-900 group-hover:underline">{row.title}</p>
                  <p className="mt-1 text-stone-600">{row.subtitle}</p>
                </div>
                <p className="mt-2 text-xs text-stone-600 md:mt-0 md:text-sm"><span className="md:hidden">{receivedLabel} </span>{row.received}</p>
                <div className="mt-3 flex flex-wrap gap-2 md:mt-0">{row.badge}</div>
                <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs text-stone-600 md:mt-0 md:block">
                  {row.pending && <p className={"font-bold tabular-nums md:mb-1 md:text-sm " + (row.overdue ? "text-red-700" : "text-stone-900")}>{row.remaining}</p>}
                  <p>{row.deadline}</p>
                </div>
                <ChevronRight size={17} aria-hidden className="absolute top-5 right-4 text-stone-500 group-hover:text-brand-700 md:static" />
              </Link>
            </li>
          ))}
        </ul>
        {!visible.length && <div role="status" className="px-4 py-10 text-center text-sm">
          <p>{term ? "No matching records in this view." : filter === "Overdue" ? "Nothing is overdue." : "No records in this view."}</p>
          <button type="button" className="min-h-11 font-semibold text-brand-700 hover:underline" onClick={() => { setQuery(""); setFilter("All"); }}>Show all records</button>
        </div>}
      </div>
    </section>
  );
}
