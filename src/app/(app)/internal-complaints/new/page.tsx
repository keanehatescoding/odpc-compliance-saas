import type { Metadata } from "next";
import { BackLink, PageHeader } from "@/components/ui";
import { todayInKenya } from "@/lib/dates";
import { listActivities } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";
import { InternalComplaintForm } from "../internal-complaint-form";

export const metadata: Metadata = { title: "Log a complaint" };

export default async function NewInternalComplaintPage() {
  const { org } = await requireOrgContext();
  const activities = await listActivities(org.id);
  return (
    <>
      <BackLink href="/internal-complaints">Internal complaints</BackLink>
      <PageHeader title="Log a complaint" description="Log it the day it arrives, even if you don't know much yet. You can add what you did later." />
      <InternalComplaintForm activities={activities.map((a) => ({ id: a.id, name: a.name }))} receivedOn={todayInKenya()} />
    </>
  );
}
