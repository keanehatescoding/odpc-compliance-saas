import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteInternalComplaint } from "@/app/actions/internal-complaints";
import { RecordHistory } from "@/components/activity-list";
import { DeleteButton } from "@/components/delete-button";
import { BackLink, Card, cx, InternalComplaintStatusBadge, PageHeader } from "@/components/ui";
import { formatDate, todayInKenya } from "@/lib/dates";
import {
  ALSO_LOG,
  daysWaited,
  HANDLING_STEPS,
  INTERNAL_COMPLAINT_KIND_SHORT,
  internalComplaintGaps,
  internalComplaintStatus,
  type InternalComplaintKind,
} from "@/lib/internal-complaint";
import { getInternalComplaint, listActivities } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";
import { isUuid } from "@/lib/uuid";
import { InternalComplaintForm } from "../internal-complaint-form";

export const metadata: Metadata = { title: "Internal complaint" };

export default async function InternalComplaintPage({ params }: PageProps<"/internal-complaints/[id]">) {
  const { id } = await params;
  const { org } = await requireOrgContext();
  const complaint = isUuid(id) ? await getInternalComplaint(org.id, id) : null;
  if (!complaint) notFound();
  const activities = await listActivities(org.id);

  const today = todayInKenya();
  const status = internalComplaintStatus(complaint, today);
  const gaps = internalComplaintGaps(complaint);
  const waited = daysWaited(complaint, today);
  const days = `${waited} ${waited === 1 ? "day" : "days"}`;
  const also = ALSO_LOG[complaint.kind as InternalComplaintKind];

  return (
    <>
      <BackLink href="/internal-complaints">Internal complaints</BackLink>
      <PageHeader
        title={INTERNAL_COMPLAINT_KIND_SHORT[complaint.kind as InternalComplaintKind]}
        description={`Received ${formatDate(complaint.receivedOn)}`}
        actions={<DeleteButton action={deleteInternalComplaint.bind(null, complaint.id)} />}
      />

      <Card className={cx("mb-6 max-w-3xl", status === "overdue" && "border-amber-300 bg-amber-50")}>
        <InternalComplaintStatusBadge status={status} />
        <p className="mt-3 text-sm text-stone-700">
          {status === "replied"
            ? `You replied on ${formatDate(complaint.repliedOn)}, ${waited === 0 ? "the day it arrived" : `${days} after it arrived`}.`
            : `${waited === 0 ? "It arrived today" : `They have waited ${days}`}${complaint.replyBy ? `. You meant to reply by ${formatDate(complaint.replyBy)}` : ""}. The law sets no deadline for this, but someone who hears nothing can go to the Data Commissioner.`}
        </p>
        {gaps.length > 0 && (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-stone-700">
            {gaps.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        )}
        {status !== "replied" && also && (
          <p className="mt-3 text-sm text-stone-700">
            {also.text}{" "}
            <Link href={also.href} className="font-medium hover:underline">
              {also.label}
            </Link>
          </p>
        )}
        {status === "replied" && (
          <p className="mt-3 text-sm text-stone-700">
            If the ODPC writes to you about it,{" "}
            <Link href="/complaints/new" className="font-medium hover:underline">
              log its letter
            </Link>
            . You then have 21 days to respond.
          </p>
        )}
        <details className="mt-3 text-sm text-stone-700">
          <summary className="cursor-pointer font-medium">How to handle a complaint</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {HANDLING_STEPS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-stone-600">
            The checks on someone acting for another person, the right to go to the Data Commissioner and the log itself come from
            the ODPC&apos;s 2026 guidance note on data protection policies. The rest is good practice.
          </p>
        </details>
      </Card>

      <InternalComplaintForm complaint={complaint} activities={activities.map((a) => ({ id: a.id, name: a.name }))} />
      <RecordHistory orgId={org.id} subjectId={complaint.id} />
    </>
  );
}
