import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { ResponseList } from "@/components/response-list";
import Link from "next/link";
import { buttonClass, ComplaintStatusBadge, EmptyState, PageHeader, Pill } from "@/components/ui";
import { awaitsResponse, complaintStatus, daysToAct, formatDaysLeft, kindInfo, respondedLate } from "@/lib/complaint";
import { formatDate, todayInKenya } from "@/lib/dates";
import { listComplaints } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";

export const metadata: Metadata = { title: "ODPC complaints" };

export default async function ComplaintsPage() {
  const { org } = await requireOrgContext();
  const today = todayInKenya();
  const rows = (await listComplaints(org.id)).map((c) => ({ ...c, status: complaintStatus(c, today) }));

  const rank = (row: (typeof rows)[number]) => awaitsResponse(row.status) ? daysToAct(row, today) : Number.MAX_SAFE_INTEGER;
  rows.sort((a, b) => rank(a) - rank(b));

  return (
    <>
      <PageHeader
        title="ODPC complaints"
        description="Track complaints, notices and requests for information from the ODPC."
        actions={
          <Link href="/complaints/new" className={buttonClass.primary}>
            <Plus size={16} /> Log a complaint or notice
          </Link>
        }
      />

      {rows.length === 0 ? (
        <EmptyState title="Nothing from the ODPC logged">
          When the ODPC writes to say someone has complained about how you handled their data, log it here the day it
          arrives. The 21 days to respond count from that day, and the ODPC decides without you if you miss them.
        </EmptyState>
      ) : (
        <ResponseList otherLabel="Responded or closed" heading="ODPC correspondence" placeholder="Search by reference, name or type"
          rows={rows.map(c => ({
            href: "/complaints/" + c.id, title: kindInfo(c.kind).label,
            subtitle: [c.reference, c.complainant].filter(Boolean).join(" \u00b7 ") || c.summary,
            received: formatDate(c.receivedOn), pending: awaitsResponse(c.status), overdue: c.status === "overdue",
            badge: <><ComplaintStatusBadge status={c.status} />{respondedLate(c) && <Pill tone="amber">Late</Pill>}</>,
            remaining: formatDaysLeft(daysToAct(c, today)),
            deadline: awaitsResponse(c.status) ? "Due " + formatDate(c.dueOn) : c.closedOn ? "Closed " + formatDate(c.closedOn) : "Responded " + formatDate(c.respondedOn),
          }))}
        />
      )}
    </>
  );
}
