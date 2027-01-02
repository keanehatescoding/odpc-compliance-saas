import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink, PageHeader } from "@/components/ui";
import { todayInKenya } from "@/lib/dates";
import { getProcessor } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";
import { isUuid } from "@/lib/uuid";
import { SubProcessorForm } from "../../../sub-processor-form";

export const metadata: Metadata = { title: "Add a sub-processor" };

export default async function NewSubProcessorPage({ params }: PageProps<"/processors/[id]/sub-processors/new">) {
  const { id } = await params;
  const { org } = await requireOrgContext();
  const processor = isUuid(id) ? await getProcessor(org.id, id) : null;
  if (!processor) notFound();
  return (
    <>
      <BackLink href={`/processors/${processor.id}`}>{processor.name}</BackLink>
      <PageHeader
        title="Add a sub-processor"
        description={`Someone ${processor.name} passes your data to. Add them even if you haven't authorised them yet.`}
      />
      <SubProcessorForm processor={{ id: processor.id, name: processor.name }} today={todayInKenya()} />
    </>
  );
}
