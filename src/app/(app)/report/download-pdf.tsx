"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import type { ComplianceReport } from "@/lib/compliance-report";
import { buttonClass } from "@/components/ui";

type ReportProps = {
  report: ComplianceReport;
  organisation: string;
  identity: string;
  period: string;
  note: string;
};

function definition({ report, organisation, identity, period, note }: ReportProps): TDocumentDefinitions {
  const green = "#095738";
  const content: Content[] = [
    { text: organisation, bold: true, color: green, fontSize: 14 },
    { text: "Compliance report", bold: true, fontSize: 22, margin: [0, 4, 0, 8] },
    identity, period,
    { text: "Summary", style: "heading" },
    { text: report.openCount + (report.openCount === 1 ? " open item" : " open items"), margin: [0, 0, 0, 8] },
    {
      layout: "lightHorizontalLines",
      table: {
        widths: ["*", 70],
        body: report.sections.map((s, i) => [
          { text: (i + 1) + ". " + s.heading, linkToDestination: s.key },
          { text: s.open.length ? s.open.length + " open" : "None open", alignment: "right" },
        ]),
      },
    },
  ];
  report.sections.forEach((s, i) => {
    content.push({
      text: (i + 1) + ". " + s.heading, id: s.key, style: "heading",
      pageBreak: i === 0 ? "before" : undefined,
    }, { text: s.basis, color: "#505c56", margin: [0, 0, 0, 6] });
    for (const fact of s.facts) {
      content.push({ text: [{ text: fact.label + ": ", bold: true }, fact.value], margin: [0, 0, 0, 3] });
    }
    if (s.table?.rows.length) {
      content.push({
        layout: "lightHorizontalLines", fontSize: 8, margin: [0, 6, 0, 6],
        table: {
          headerRows: 1, widths: s.table.columns.map(() => "*"),
          body: [s.table.columns.map(text => ({ text, bold: true, color: green })), ...s.table.rows],
        },
      });
    }
    if (s.open.length) content.push({ text: "Open items", bold: true, color: "#854307" }, { ul: s.open });
    else content.push({ text: "Nothing open.", color: green });
  });
  content.push({ text: note, margin: [0, 18, 0, 0], color: "#505c56" });
  return {
    pageSize: "A4", pageMargins: [38, 36, 38, 44], content,
    defaultStyle: { fontSize: 10, lineHeight: 1.2, color: "#1c2822" },
    styles: { heading: { fontSize: 14, bold: true, color: green, margin: [0, 16, 0, 6] } },
    pageBreakBefore: (node, following) => node.style === "heading" && following.length === 0,
    footer: (page, total) => ({
      text: "Kinga   /   Compliance report     •     " + page + " of " + total,
      alignment: "right", margin: [0, 12, 38, 0], fontSize: 8, color: green,
    }),
  };
}

export function DownloadPdfButton(props: ReportProps) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const [pdf, fonts] = await Promise.all([import("pdfmake/build/pdfmake"), import("pdfmake/build/vfs_fonts")]);
      const document = pdf.default.createPdf(definition(props), undefined, undefined, fonts.default);
      await new Promise<void>(resolve => document.download("compliance-report.pdf", resolve));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" onClick={download} disabled={busy} className={buttonClass.primary}>
        <Download size={16} />{busy ? "Preparing..." : "Download PDF"}
      </button>
      {failed && <p role="alert" className="basis-full text-sm text-red-700">Download failed. Try Print and choose Save as PDF.</p>}
    </>
  );
}
