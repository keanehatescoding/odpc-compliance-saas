import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { deleteSubProcessor } from "@/app/actions/processors";
import { DeleteButton } from "@/components/delete-button";
import { BackLink, PageHeader } from "@/components/ui";
import { todayInKenya } from "@/lib/dates";
import { getSubProcessor } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";
import { isUuid } from "@/lib/uuid";
import { SubProcessorForm } from "../../../sub-processor-form";

export const metadata: Metadata = { title: "Sub-processor" };

export default async function SubProcessorPage({ params }: PageProps<"/processors/[id]/sub-processors/[subId]">) {
  const { id, subId } = await params;
  const { org } = await requireOrgContext();
  const found = isUuid(id) && isUuid(subId) ? await getSubProcessor(org.id, id, subId) : null;
  if (!found) notFound();
  const { sub, processor } = found;
  return (
    <>
      <BackLink href={`/processors/${processor.id}`}>{processor.name}</BackLink>
      <PageHeader
        title={sub.name}
        description={`A sub-processor of ${processor.name}`}
        actions={<DeleteButton action={deleteSubProcessor.bind(null, processor.id, sub.id)} />}
      />
      <SubProcessorForm processor={{ id: processor.id, name: processor.name }} sub={sub} today={todayInKenya()} />
    </>
  );
}
