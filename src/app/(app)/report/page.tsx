import type { Metadata } from "next";
import { ArrowUp, ChevronRight } from "lucide-react";
import Link from "next/link";
import { DownloadPdfButton } from "./download-pdf";
import { PrintButton } from "@/components/print-button";
import { BackLink, buttonClass } from "@/components/ui";
import { REPORT_PERIOD_MONTHS, type ReportSection } from "@/lib/compliance-report";
import { formatDate } from "@/lib/dates";
import { SECTORS, type Sector } from "@/lib/dpa";
import { getComplianceReport } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";

export const metadata: Metadata = { title: "Compliance report" };

export default async function ComplianceReportPage() {
  const { org } = await requireOrgContext();
  const report = await getComplianceReport(org, new Date());
  const withOpen = report.sections.filter((s) => s.open.length > 0);

  const sector = SECTORS[org.sector as Sector];
  const identity = [sector, org.kraPin && "KRA PIN " + org.kraPin, "Prepared " + formatDate(report.preparedOn)].filter(Boolean).join(" ? ");
  const period = `Breaches, data subject requests, ODPC complaints, disposals and training cover the ${REPORT_PERIOD_MONTHS} months from ${formatDate(report.periodFrom)}.`;
  const note = "This report reflects the records saved in Kinga on " + formatDate(report.preparedOn) + ". It is not a legal opinion or a finding of compliance.";
  return (
    <div className="mx-auto max-w-6xl wrap-anywhere">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <BackLink href="/dashboard">Dashboard</BackLink>
        <div className="flex flex-wrap gap-2">
          <PrintButton />
          <DownloadPdfButton report={report} organisation={org.name} identity={identity} period={period} note={note} />
        </div>
      </div>

      <article>
        <header className="mb-6">
          <p className="text-sm font-semibold text-brand-700">{org.name}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-brand-900">Compliance report</h1>
          <p className="mt-2 text-sm text-stone-700">{identity}</p>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-stone-600">{period}</p>
        </header>
        <section id="summary" className="mb-6 scroll-mt-4 rounded-xl border border-stone-200 bg-white p-4 sm:p-6 print:break-inside-avoid print:border-0 print:p-0">
          <h2 className="text-lg font-bold">Summary</h2>
          <p className="mt-1 mb-4 text-sm text-stone-600">
            {report.openCount ? `${report.openCount} open ${report.openCount === 1 ? "item" : "items"} across ${withOpen.length} of ${report.sections.length} areas.` : "No open items in the saved records."}
          </p>
          <ol className="grid gap-x-8 md:grid-cols-2 print:grid-cols-2">
            {report.sections.map((s, i) => (
              <li key={s.key} className="border-t border-stone-100">
                <a href={`#${s.key}`} className="flex min-h-11 items-center gap-2 py-2 text-sm hover:bg-brand-50 print:min-h-0">
                  <span className="w-5 shrink-0 text-xs text-stone-500 tabular-nums">{i + 1}</span>
                  <span className="flex-1">{s.heading}</span>
                  <span className={s.open.length ? "rounded-md bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-900" : "text-xs text-stone-500"}>
                    {s.open.length ? s.open.length + " open" : "None open"}
                  </span>
                  <ChevronRight size={15} className="text-stone-400 print:hidden" />
                </a>
              </li>
            ))}
          </ol>
        </section>

        {report.sections.map((s, i) => (
          <Section key={s.key} section={s} number={i + 1} />
        ))}

        <p className="mt-8 border-t border-stone-300 pt-4 text-xs text-stone-500">
          {note}
        </p>
      </article>
    </div>
  );
}

function Section({ section: s, number }: { section: ReportSection; number: number }) {
  return (
    <section className="mb-5 scroll-mt-6 rounded-xl border border-stone-200 bg-white p-4 sm:p-6 print:border-0 print:p-0" id={s.key}>
      <div className="mb-2 break-after-avoid">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-lg font-semibold">
            {number}. {s.heading}
          </h2>
          <Link href={s.href} className={`no-print ${buttonClass.link}`}>
            Open records
          </Link>
        </div>
        <p className="text-xs text-stone-500">{s.basis}</p>
      </div>

      {s.facts.length > 0 && (
        <dl className="space-y-2 text-sm sm:grid sm:grid-cols-[16rem_1fr] sm:gap-x-4 sm:gap-y-1 sm:space-y-0">
          {s.facts.map((f) => (
            <div key={f.label} className="sm:contents">
              <dt className="text-stone-600">{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {s.table && (
        <div className="overflow-x-auto print:overflow-visible">
        <table className="mt-3 min-w-full border-collapse text-left text-sm wrap-normal print:w-full print:table-fixed print:text-xs print:wrap-anywhere">
          <thead>
            <tr className="border-b border-stone-300 text-xs text-stone-600 uppercase">
              {s.table.columns.map((c) => (
                <th key={c} className="py-2 pr-3 font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.table.rows.map((row, r) => (
              <tr key={r} className="break-inside-avoid border-b border-stone-200 align-top">
                {row.map((cell, c) => (
                  <td key={c} className="py-2 pr-3">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}

      <div className="mt-4 text-sm [&:has(ul)]:rounded-lg [&:has(ul)]:bg-amber-50 [&:has(ul)]:p-3">
        {s.open.length === 0 ? (
          <p className="text-stone-600">Nothing open.</p>
        ) : (
          <>
            <p className="font-medium">Open</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {s.open.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          </>
        )}
      </div>
      <a href="#summary" className="no-print mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-700 hover:underline"><ArrowUp size={15} />Back to summary</a>
    </section>
  );
}
