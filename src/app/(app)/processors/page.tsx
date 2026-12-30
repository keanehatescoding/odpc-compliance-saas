import { Plus } from "lucide-react";
import { ProtectionRecords } from "@/components/protection-records";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, EmptyState, PageHeader, Pill, ProcessorStatusBadge } from "@/components/ui";
import { formatDate, todayInKenya } from "@/lib/dates";
import { PROCESSOR_STATUS_LABEL, processorStatus } from "@/lib/processor";
import { listProcessorLinks, listProcessors } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";

export const metadata: Metadata = { title: "Processors" };

export default async function ProcessorsPage() {
  const { org } = await requireOrgContext();
  const today = todayInKenya();
  const [processors, links] = await Promise.all([listProcessors(org.id), listProcessorLinks(org.id)]);
  const rows = processors.map((p) => ({
    ...p,
    status: processorStatus(p, today),
    activities: links.filter((l) => l.processorId === p.id).length,
  }));

  return (
    <>
      <PageHeader
        title="Processors"
        description="Track suppliers that handle personal data for you, the activities they support and their contracts."
        actions={
          <Link href="/processors/new" className={buttonClass.primary}>
            <Plus size={16} aria-hidden />
            Add a processor
          </Link>
        }
      />

      {rows.length === 0 ? (
        <EmptyState title="No processors listed">
          Think of anyone outside your organisation who stores or works with the personal data you collect: software
          vendors, bulk SMS and email services, accountants, payroll and HR providers, CCTV and security firms, cloud
          storage. You stay responsible for what they do with it.
        </EmptyState>
      ) : (
        <ProtectionRecords
          title="Suppliers"
          placeholder="Search supplier or service"
          columns={["Processor", "Activities", "Contract"]}
          rows={rows.map((p) => ({
            id: p.id,
            search: [p.name, p.service].filter(Boolean).join(" "),
            status: PROCESSOR_STATUS_LABEL[p.status],
            cells: [
              <div key="0">
                <Link href={`/processors/${p.id}`} className="font-bold text-brand-700 hover:underline">
                  {p.name}
                </Link>
                <p className="mt-0.5 line-clamp-2 text-stone-600">{p.service}</p>
                {p.outsideKenya && (
                  <p className="mt-1">
                    <Pill>Outside Kenya</Pill>
                  </p>
                )}
              </div>,
              <div key="1">
                {p.activities}
              </div>,
              <div key="2">
                <ProcessorStatusBadge status={p.status} />
                {p.contractSignedOn && (
                  <p className="mt-1 text-xs text-stone-600">
                    Signed {formatDate(p.contractSignedOn)}
                    {p.contractReviewOn && ` · review ${formatDate(p.contractReviewOn)}`}
                  </p>
                )}
              </div>,
            ],
          }))}
        />
      )}
    </>
  );
}
