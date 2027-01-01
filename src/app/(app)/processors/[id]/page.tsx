import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteProcessor } from "@/app/actions/processors";
import { RecordHistory } from "@/components/activity-list";
import { DeleteButton } from "@/components/delete-button";
import { BackLink, buttonClass, Card, cx, FormMessage, PageHeader, Pill, ProcessorStatusBadge } from "@/components/ui";
import { formatDate, todayInKenya } from "@/lib/dates";
import { CONTRACT_TERMS, daysToReview, processorGaps, processorStatus, subProcessorGaps } from "@/lib/processor";
import { getProcessor, listActivities, listProcessorLinks, listSubProcessors, listTransfers } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";
import { isUuid } from "@/lib/uuid";
import { ProcessorForm } from "../processor-form";

export const metadata: Metadata = { title: "Processor" };

export default async function ProcessorPage({ params, searchParams }: PageProps<"/processors/[id]">) {
  const { id } = await params;
  const { kept } = await searchParams;
  const { org } = await requireOrgContext();
  const processor = isUuid(id) ? await getProcessor(org.id, id) : null;
  if (!processor) notFound();

  const [activities, links, allSubs, transfers] = await Promise.all([
    listActivities(org.id),
    listProcessorLinks(org.id),
    listSubProcessors(org.id),
    listTransfers(org.id),
  ]);
  const linkedIds = links.filter((l) => l.processorId === processor.id).map((l) => l.activityId);
  const linked = activities.filter((a) => linkedIds.includes(a.id));

  const subs = allSubs
    .filter((s) => s.processorId === processor.id)
    .map((s) => ({ ...s, gaps: subProcessorGaps(s, processor.name, linked, transfers) }));
  // Where the organisation is itself the processor, its own suppliers need the controller's authorisation.
  const onBehalf = linked.filter((a) => a.role === "processor");

  const today = todayInKenya();
  const status = processorStatus(processor, today);
  const gaps = processorGaps(processor, linked);
  const reviewIn = daysToReview(processor, today);

  return (
    <>
      <BackLink href="/processors">Processors</BackLink>
      <PageHeader
        title={processor.name}
        actions={
          <DeleteButton
            action={deleteProcessor.bind(null, processor.id, subs.map((s) => s.id))}
            also={
              subs.length > 0
                ? `This also deletes the record of ${subs.length === 1 ? `its sub-processor ${subs[0].name}` : `its ${subs.length} sub-processors`}, with when you authorised them.`
                : undefined
            }
          />
        }
      />
      {kept === "1" && (
        <div className="mb-6 max-w-3xl">
          <FormMessage message="Nothing was deleted: someone added a sub-processor after you opened this page. Check the list below before deleting." />
        </div>
      )}

      <Card
        className={cx(
          "mb-6 max-w-3xl",
          status === "no_contract" && "border-red-300 bg-red-50",
          status === "review_due" && "border-amber-300 bg-amber-50",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ProcessorStatusBadge status={status} />
          {processor.contractSignedOn && <p className="text-sm text-stone-700">Signed {formatDate(processor.contractSignedOn)}</p>}
        </div>
        {status === "review_due" && (
          <p className="mt-3 text-sm text-stone-700">
            The contract was due for review on <strong>{formatDate(processor.contractReviewOn)}</strong>. Check it still
            matches what they do for you, then set the next review date.
          </p>
        )}
        {status === "in_place" && reviewIn !== null && (
          <p className="mt-3 text-sm text-stone-700">
            Next review on {formatDate(processor.contractReviewOn)}, in {reviewIn} {reviewIn === 1 ? "day" : "days"}.
          </p>
        )}
        {gaps.length > 0 && (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-stone-700">
            {gaps.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        )}
        <details className="mt-3 text-sm text-stone-700">
          <summary className="cursor-pointer font-medium">What the contract should say</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {CONTRACT_TERMS.map((t) => (
              <li key={t.term}>
                {t.term} <span className="text-stone-500">({t.basis})</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-stone-600">
            &quot;s.&quot; is a section of the Data Protection Act, 2019 and &quot;reg.&quot; a regulation of the General Regulations, 2021. A
            checklist, not legal advice. Have a lawyer review the contract itself.
          </p>
        </details>
        {onBehalf.length > 0 && (
          <p className="mt-3 text-sm text-stone-700">
            You handle {onBehalf.map((a) => a.name).join(", ")} as a processor for someone else, so {processor.name} is your
            sub-processor there. Regulation 25 says you need the controller&apos;s authorisation before using them, and a contract with
            the same particulars.
          </p>
        )}
      </Card>

      <Card className="mb-6 max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Who they pass the data to</h2>
          <Link href={`/processors/${processor.id}/sub-processors/new`} className={buttonClass.secondary}>
            Add a sub-processor
          </Link>
        </div>
        <p className="mt-2 text-sm text-stone-600">
          Regulation 25 says a processor needs your authorisation before it brings in anyone else, such as the cloud host its system runs
          on, and must have a contract with them that carries the same particulars as yours. It stays liable to you for what they do.
        </p>
        {subs.length === 0 ? (
          <p className="mt-3 text-sm text-stone-700">None recorded. Ask {processor.name} who else handles your data.</p>
        ) : (
          <ul className="mt-3 divide-y divide-stone-100 border-t border-stone-100">
            {subs.map((s) => (
              <li key={s.id} className="py-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/processors/${processor.id}/sub-processors/${s.id}`} className="font-medium hover:underline">
                    {s.name}
                  </Link>
                  {s.authorisedOn ? <Pill>Authorised {formatDate(s.authorisedOn)}</Pill> : <Pill tone="red">Not authorised</Pill>}
                  {!s.sameTerms && <Pill tone="amber">Terms not confirmed</Pill>}
                  {s.outsideKenya && <Pill>Outside Kenya</Pill>}
                </div>
                <p className="mt-0.5 text-stone-600">{s.service}</p>
                {s.gaps.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-700">
                    {s.gaps.map((g) => (
                      <li key={g}>{g}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ProcessorForm processor={processor} activities={activities.map((a) => ({ id: a.id, name: a.name }))} linkedActivityIds={linkedIds} />
      <RecordHistory orgId={org.id} subjectId={processor.id} />
    </>
  );
}
