import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { ResponseList } from "@/components/response-list";
import Link from "next/link";
import { buttonClass, EmptyState, PageHeader, Pill, RequestStatusBadge } from "@/components/ui";
import { formatDate, todayInKenya } from "@/lib/dates";
import { listSubjectRequests } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";
import {
  daysToRespond,
  formatDaysLeft,
  isOpen,
  kindInfo,
  requestStatus,
  respondedLate,
  responseDueOn,
} from "@/lib/subject-request";

export const metadata: Metadata = { title: "Data subject requests" };

export default async function RequestsPage() {
  const { org } = await requireOrgContext();
  const today = todayInKenya();
  const rows = (await listSubjectRequests(org.id)).map((r) => ({ ...r, status: requestStatus(r, today) }));

  const rank = (row: (typeof rows)[number]) => isOpen(row.status) ? daysToRespond(row, today) : Number.MAX_SAFE_INTEGER;
  rows.sort((a, b) => rank(a) - rank(b));

  return (
    <>
      <PageHeader
        title="Data subject requests"
        description="Track requests about personal data and record how you responded."
        actions={
          <Link href="/requests/new" className={buttonClass.primary}>
            <Plus size={16} /> Log a request
          </Link>
        }
      />

      {rows.length === 0 ? (
        <EmptyState title="No requests logged">
          When a parent, patient, customer or member of staff asks what data you hold on them, or asks you to correct or
          delete it, log it here on the day it arrives. The deadline counts from that day.
        </EmptyState>
      ) : (
        <ResponseList otherLabel="Answered" heading="Request" placeholder="Search by name or request type"
          rows={rows.map(r => ({
            href: "/requests/" + r.id, title: r.requesterName, subtitle: kindInfo(r.kind).label,
            received: formatDate(r.receivedOn), pending: isOpen(r.status), overdue: r.status === "overdue",
            badge: <><RequestStatusBadge status={r.status} />{!isOpen(r.status) && respondedLate(r) && <Pill tone="amber">Late</Pill>}</>,
            remaining: formatDaysLeft(daysToRespond(r, today)),
            deadline: isOpen(r.status) ? "Due " + formatDate(responseDueOn(r)) : "Responded " + formatDate(r.respondedOn),
          }))}
        />
      )}
    </>
  );
}
