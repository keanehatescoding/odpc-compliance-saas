import type { Metadata } from "next";
import Link from "next/link";
import { ParticularsPrompt } from "@/components/particulars-prompt";
import { buttonClass, Card, cx, EmptyState, PageHeader, Pill } from "@/components/ui";
import type { ProcessingActivity } from "@/db/schema";
import { ChevronRight, Search } from "lucide-react";
import { automatedDecisionIssues } from "@/lib/automated-decision";
import { directMarketingIssues } from "@/lib/direct-marketing";
import { LAWFUL_BASES, type LawfulBasis } from "@/lib/dpa";
import { childrenDataIssues } from "@/lib/children-data";
import { dataLocalisationIssues, type LocalisationProcessor, processorsByActivity } from "@/lib/data-localisation";
import { indirectCollectionIssues } from "@/lib/indirect-collection";
import { suggestionFromQuery } from "@/lib/particulars";
import { listActivities, listDpias, listProcessorLinks, listProcessors } from "@/lib/queries";
import { dpiaRecommended } from "@/lib/ropa";
import { requireOrgContext } from "@/lib/session";

export const metadata: Metadata = { title: "Records of processing" };

/** A flag whose record may have gaps. The words say so, not just the colour. */
function FlagPill({ label, incomplete }: { label: string; incomplete: boolean }) {
  return <Pill tone={incomplete ? "amber" : "stone"}>{incomplete ? `${label}: details missing` : label}</Pill>;
}

const FILTERS: Record<string, { label: string; test: (a: ProcessingActivity) => boolean }> = {
  all: { label: "All", test: () => true },
  dpia: { label: "DPIA recommended", test: dpiaRecommended },
  sensitive: { label: "Sensitive data", test: (a) => a.sensitiveCategories.length > 0 },
  indirect: { label: "Collected from others", test: (a) => a.indirectCollection },
  children: { label: "Children's data", test: (a) => a.involvesChildren },
  "cross-border": { label: "Outside Kenya", test: (a) => a.crossBorder },
  kenya: { label: "Kept in Kenya", test: (a) => a.kenyaDataPurpose !== null },
  automated: { label: "Automated decisions", test: (a) => a.automatedDecisions },
  marketing: { label: "Direct marketing", test: (a) => a.directMarketing },
};

function ActivityFlags({ a, assessed, processorsOf }: { a: ProcessingActivity; assessed: Set<string | null>; processorsOf: (id: string) => (LocalisationProcessor & { id: string })[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {assessed.has(a.id) ? <Pill>DPIA done</Pill> : dpiaRecommended(a) && <Pill tone="amber">DPIA</Pill>}
      {a.sensitiveCategories.length > 0 && <Pill tone="red">Sensitive</Pill>}
      {a.indirectCollection && <FlagPill label="From others" incomplete={indirectCollectionIssues(a).length > 0} />}
      {a.crossBorder && <Pill>Outside Kenya</Pill>}
      {a.kenyaDataPurpose && <FlagPill label="Kept in Kenya" incomplete={dataLocalisationIssues(a, processorsOf(a.id)).length > 0} />}
      {a.involvesChildren && <FlagPill label="Children" incomplete={childrenDataIssues(a).length > 0} />}
      {a.automatedDecisions && <FlagPill label="Automated decisions" incomplete={automatedDecisionIssues(a).length > 0} />}
      {a.directMarketing && <FlagPill label="Marketing" incomplete={directMarketingIssues(a).length > 0} />}
    </div>
  );
}

export default async function RopaPage({ searchParams }: PageProps<"/ropa">) {
  const { org } = await requireOrgContext();
  const query = await searchParams;
  const raw = query.filter;
  const search = typeof query.q === "string" ? query.q.trim() : "";
  const suggestion = suggestionFromQuery(query);
  const filter = typeof raw === "string" && Object.hasOwn(FILTERS, raw) ? raw : "all";
  const [all, dpias, processors, links] = await Promise.all([listActivities(org.id), listDpias(org.id), listProcessors(org.id), listProcessorLinks(org.id)]);
  const processorsOf = processorsByActivity(processors, links);
  const assessed = new Set(dpias.map((d) => d.dpia.activityId));
  const filtered = all.filter(FILTERS[filter].test);
  const q = search.toLowerCase();
  const shown = q ? filtered.filter((a) => a.name.toLowerCase().includes(q) || a.purpose?.toLowerCase().includes(q)) : filtered;

  return (
    <>
      <PageHeader
        title="Processing records"
        description="Record what personal data you use, why you need it and how you protect it."
        actions={
          <>
            <Link href="/ropa/templates" className={buttonClass.secondary}>
              Add from templates
            </Link>
            <Link href="/ropa/new" className={buttonClass.primary}>
              New activity
            </Link>
          </>
        }
      />

      {suggestion && <ParticularsPrompt change={suggestion} />}
      {query.custom === "1" && (
        <p className="mb-6 rounded-lg border border-brand-100 bg-white p-4 text-sm text-stone-700">
          You chose to write your own activity during setup.{" "}
          <Link href="/ropa/new" className="font-semibold text-brand-700 hover:underline">Write it now</Link>
        </p>
      )}

      {all.length === 0 ? (
        <EmptyState title="No processing activities yet">
          The quickest way to start is with the templates for your sector. Pick the ones that apply, then edit them.
          <div className="mt-4">
            <Link href="/ropa/templates" className={buttonClass.primary}>
              Browse templates
            </Link>
          </div>
        </EmptyState>
      ) : (
        <>
          <div className="mb-4 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <form className="relative w-full sm:max-w-xs" action="/ropa" method="get">
                {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
                <input
                  type="search" aria-label="Search by activity or purpose"
                  name="q"
                  placeholder="Search by activity or purpose"
                  defaultValue={search}
                  className="w-full rounded-md border border-stone-300 bg-white py-3 pl-3 pr-12 text-sm placeholder:text-stone-400 focus:border-brand-600 focus:ring-1 focus:ring-brand-600"
                />
                <button type="submit" aria-label="Search" className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-brand-700 hover:bg-brand-50"><Search size={18} /></button>
              </form>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <Link href="/ropa/notice" className={buttonClass.link}>
                  Privacy notice
                </Link>
                <a href="/ropa/export.csv" className={buttonClass.link}>
                  Export CSV
                </a>
                <Link href="/ropa/print" className={buttonClass.link}>
                  Print / PDF
                </Link>
              </div>
            </div>
            <form action="/ropa" className="flex gap-2 sm:hidden">
              {search && <input type="hidden" name="q" value={search} />}
              <select aria-label="Filter activities" name="filter" defaultValue={filter} key={filter} className="min-h-11 min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-2 text-sm">
                {Object.entries(FILTERS).map(([key, f]) => <option key={key} value={key}>{f.label} ({all.filter(f.test).length})</option>)}
              </select>
              <button className={buttonClass.secondary}>Apply</button>
            </form>
            <nav className="hidden flex-wrap gap-2 sm:flex" aria-label="Filter activities">
              {Object.entries(FILTERS).map(([key, f]) => (
                <Link
                  key={key}
                  href={key === "all" ? (search ? `/ropa?q=${encodeURIComponent(search)}` : "/ropa") : (search ? `/ropa?filter=${key}&q=${encodeURIComponent(search)}` : `/ropa?filter=${key}`)}
                  aria-current={filter === key ? "page" : undefined}
                  className={cx(
                    "shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition-colors",
                    filter === key ? "bg-brand-700 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100",
                  )}
                >
                  {f.label} ({all.filter(f.test).length})
                </Link>
              ))}
            </nav>
          </div>

          {(search || filter !== "all") && (
            <p className="mb-4 text-sm wrap-anywhere text-stone-600">
              Showing {shown.length} of {all.length} {all.length === 1 ? "activity" : "activities"}
              {search && <> matching &ldquo;{search}&rdquo;</>}
              <Link href="/ropa" className="ml-3 font-semibold text-brand-700 underline">Clear filters</Link>
            </p>
          )}

          {/* Desktop table */}
          <Card className="hidden overflow-x-auto p-0 md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs text-stone-600 uppercase">
                <tr>
                  <th className="w-[35%] px-4 py-3 font-medium">Activity</th>
                  <th className="w-[20%] px-4 py-3 font-medium">Lawful basis</th>
                  <th className="w-[18%] px-4 py-3 font-medium">Data subjects</th>
                  <th className="w-[27%] px-4 py-3 font-medium">Flags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {shown.map((a) => (
                  <tr key={a.id} className="group relative align-top hover:bg-stone-50">
                    <td className="px-4 py-3">
                      <Link href={`/ropa/${a.id}`} className="font-semibold text-brand-700 after:absolute after:inset-0 group-hover:underline">
                        {a.name}
                      </Link>
                      <p className="mt-0.5 line-clamp-2 text-stone-600">{a.purpose}</p>
                    </td>
                    <td className="px-4 py-3 text-stone-700">{LAWFUL_BASES[a.lawfulBasis as LawfulBasis]}</td>
                    <td className="px-4 py-3 text-stone-700">{a.dataSubjects.join(", ")}</td>
                    <td className="px-4 py-3">
                      <ActivityFlags a={a} assessed={assessed} processorsOf={processorsOf} />
                    </td>
                  </tr>
                ))}
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-stone-500">
                      No activities match{search ? " your search" : " this filter"}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>

          {/* Mobile card list */}
          <div className="space-y-3 md:hidden">
            {shown.map((a) => (
              <Link key={a.id} href={`/ropa/${a.id}`} className="block">
                <Card className="transition-colors active:bg-stone-50">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{a.name}</p>
                      <p className="mt-1 line-clamp-2 text-sm text-stone-600">{a.purpose}</p>
                    </div>
                    <ChevronRight className="mt-0.5 size-5 shrink-0 text-stone-400" />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-500">
                    <span>{LAWFUL_BASES[a.lawfulBasis as LawfulBasis]}</span>
                    {a.dataSubjects.length > 0 && <span>· {a.dataSubjects.join(", ")}</span>}
                  </div>
                  <div className="mt-2">
                    <ActivityFlags a={a} assessed={assessed} processorsOf={processorsOf} />
                  </div>
                </Card>
              </Link>
            ))}
            {shown.length === 0 && (
              <p className="py-8 text-center text-sm text-stone-500">
                No activities match{search ? " your search" : " this filter"}.
              </p>
            )}
          </div>
        </>
      )}
    </>
  );
}
