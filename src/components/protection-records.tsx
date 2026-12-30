"use client";

import { ChevronRight, Search } from "lucide-react";
import { useState, type ReactNode } from "react";

type RecordRow = {
  id: string;
  search: string;
  status: string;
  cells: ReactNode[];
};

export function ProtectionRecords({ title, columns, rows, placeholder, multipleLinks = false }: {
  title: string;
  columns: string[];
  rows: RecordRow[];
  placeholder: string;
  multipleLinks?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const term = query.trim().toLocaleLowerCase();
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.status, (counts.get(row.status) ?? 0) + 1);
  const status = counts.has(selected) ? selected : "";
  const visible = rows.filter(row =>
    (!status || row.status === status) && (!term || row.search.toLocaleLowerCase().includes(term))
  );
  const filtered = Boolean(term || status);
  return (
    <section aria-label={title} className="min-w-0">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 className="mr-auto flex items-center gap-2 text-lg font-bold tracking-tight">
          {title}
          <span aria-live="polite" className="rounded-md bg-brand-100 px-2 py-1 text-xs text-brand-900 tabular-nums">
            {filtered ? visible.length + " of " : ""}{rows.length}
          </span>
        </h2>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <label className="relative min-w-0 flex-auto sm:w-64">
            <Search size={17} className="absolute top-3.5 left-3 text-stone-500" aria-hidden />
            <input type="search" value={query} onChange={e => setQuery(e.target.value)}
              aria-label={placeholder} placeholder={placeholder}
              className="min-h-11 w-full rounded-lg border border-stone-300 bg-white pr-3 pl-10 text-sm focus:outline-brand-700" />
          </label>
          <select value={status} onChange={e => setSelected(e.target.value)} aria-label={"Filter " + title.toLowerCase() + " by status"}
            className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm focus:outline-brand-700 sm:w-auto">
            <option value="">All statuses</option>
            {Array.from(counts, ([label, count]) => <option key={label} value={label}>{label} ({count})</option>)}
          </select>
          {filtered && <button type="button" className="min-h-11 px-2 text-sm font-semibold text-brand-700 hover:underline"
            onClick={() => { setQuery(""); setSelected(""); }}>Clear filters</button>}
        </div>
      </div>
      {!visible.length ? (
        <p role="status" className="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">No matches. Try another search or clear the filters.</p>
      ) : (
        <table aria-label={title} className="block w-full border-separate border-spacing-0 overflow-hidden rounded-xl border border-stone-200 bg-white text-left text-sm lg:table lg:[&_.rounded-full]:whitespace-nowrap">
          <thead className="hidden bg-stone-50 text-xs text-stone-600 lg:table-header-group">
            <tr>{columns.map(column => <th key={column} scope="col" className="px-4 py-3 font-semibold">{column}</th>)}</tr>
          </thead>
          <tbody className="block lg:table-row-group">
            {visible.map(row => (
              <tr key={row.id} className="group relative block border-t border-stone-200 px-4 py-4 first:border-0 hover:bg-brand-50/50 focus-within:bg-brand-50 lg:table-row">
                {row.cells.map((cell, i) => (
                  <td key={columns[i]} className={`min-w-0 align-top wrap-anywhere lg:wrap-break-word lg:table-cell lg:border-t lg:border-stone-100 lg:px-4 lg:py-4 ${i === 0
                    ? "block pr-6 lg:w-[30%]"
                    : "mt-2 grid grid-cols-[36%_1fr] gap-2 text-stone-700"}`}>
                    {i !== 0 && <span className="pt-0.5 text-xs font-medium text-stone-600 lg:hidden">{columns[i]}</span>}
                    <div className={i === 0 && !multipleLinks ? "[&_a]:after:absolute [&_a]:after:inset-0" : ""}>
                      {cell}
                    </div>
                    {i === 0 && !multipleLinks && <ChevronRight aria-hidden size={17} className="absolute top-5 right-4 text-stone-500 lg:hidden" />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
