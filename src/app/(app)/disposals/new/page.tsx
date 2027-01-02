import type { Metadata } from "next";
import { BackLink, PageHeader } from "@/components/ui";
import { todayInKenya } from "@/lib/dates";
import { listActivities } from "@/lib/queries";
import { retentionOf } from "@/lib/retention";
import { requireOrgContext } from "@/lib/session";
import { DisposalForm } from "../disposal-form";

export const metadata: Metadata = { title: "Record a disposal" };

export default async function NewDisposalPage({ searchParams }: PageProps<"/disposals/new">) {
  const { org } = await requireOrgContext();
  const [activities, query] = await Promise.all([listActivities(org.id), searchParams]);
  const check = query.check === "1";
  const wanted = typeof query.activity === "string" ? query.activity : null;
  return (
    <>
      <BackLink href="/disposals">Data disposal</BackLink>
      <PageHeader
        title={check ? "Record a retention check" : "Record a disposal"}
        description="Record it once it has been done. Add it even if you can't fill everything in yet. Kinga will show what's missing."
      />
      <DisposalForm
        activities={activities.map(retentionOf)}
        startAsCheck={check}
        activityId={activities.find((a) => a.id === wanted)?.id}
        today={todayInKenya()}
      />
    </>
  );
}
