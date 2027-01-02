import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, Card, cx, EmptyState, InternalComplaintStatusBadge, PageHeader } from "@/components/ui";
import { formatDate, todayInKenya } from "@/lib/dates";
import { daysWaited, INTERNAL_COMPLAINT_KIND_SHORT, internalComplaintGaps, internalComplaintStatus, type InternalComplaintKind } from "@/lib/internal-complaint";
import { listActivities, listInternalComplaints } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";

export const metadata: Metadata = { title: "Internal complaints" };

export default async function InternalComplaintsPage() {
  const { org } = await requireOrgContext();
  const today = todayInKenya();
  const [complaints, activities] = await Promise.all([listInternalComplaints(org.id), listActivities(org.id)]);
  const activityName = new Map(activities.map((a) => [a.id, a.name]));

  return (
    <>
      <PageHeader
        title="Internal complaints"
        description="Complaints people make straight to you about their personal data, and what you did about each. The ODPC expects one log of them all."
        actions={
          <Link href="/internal-complaints/new" className={buttonClass.primary}>
            Log a complaint
          </Link>
        }
      />

      {complaints.length === 0 ? (
        <EmptyState title="No internal complaints logged">
          When a customer, parent, patient or member of staff complains to you about how you handled their data, log it here,
          however it reached you. A letter from the ODPC goes under{" "}
          <Link href="/complaints" className="font-medium hover:underline">ODPC complaints</Link> instead, where the deadline is
          21 days.
        </EmptyState>
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs text-stone-600 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Complaint</th>
                <th className="px-4 py-3 font-medium">Received</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {complaints.map((c) => {
                const status = internalComplaintStatus(c, today);
                const waited = daysWaited(c, today);
                return (
                  <tr key={c.id} className="align-top hover:bg-stone-50">
                    <td className="px-4 py-3">
                      <Link href={`/internal-complaints/${c.id}`} className="font-medium hover:underline">
                        {INTERNAL_COMPLAINT_KIND_SHORT[c.kind as InternalComplaintKind]}
                      </Link>
                      {c.activityId && <p className="mt-0.5 text-stone-600">{activityName.get(c.activityId)}</p>}
                      <p className="mt-0.5 line-clamp-2 max-w-md text-stone-600">{c.summary}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-stone-700">{formatDate(c.receivedOn)}</td>
                    <td className="px-4 py-3">
                      <InternalComplaintStatusBadge status={status} />
                      <p className={cx("mt-1 text-xs", status === "overdue" ? "text-red-700" : "text-stone-600")}>
                        {status === "replied"
                          ? `After ${waited} ${waited === 1 ? "day" : "days"}${internalComplaintGaps(c).length > 0 ? " · record not finished" : ""}`
                          : c.replyBy
                            ? `Reply by ${formatDate(c.replyBy)}`
                            : `${waited} ${waited === 1 ? "day" : "days"} so far`}
                      </p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
