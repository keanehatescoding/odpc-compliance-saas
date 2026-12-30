import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { ResponseList } from "@/components/response-list";
import Link from "next/link";
import { Countdown } from "@/components/countdown";
import { BreachStatusBadge, buttonClass, EmptyState, PageHeader } from "@/components/ui";
import { BREACH_KINDS, type BreachStatus, breachStatus, notificationDeadline, type BreachKind } from "@/lib/breach";
import { formatDateTime } from "@/lib/dates";
import { listBreaches } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";

export const metadata: Metadata = { title: "Data breaches" };

const STATUS_ORDER: Record<BreachStatus, number> = { overdue: 0, open: 1, notified: 2, not_required: 3, closed: 4 };

export default async function BreachesPage() {
  const { org } = await requireOrgContext();
  const now = new Date();
  const rows = (await listBreaches(org.id))
    .map((b) => ({ ...b, status: breachStatus(b, now) }))
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || (a.status === "open" || a.status === "overdue" ? notificationDeadline(a).getTime() - notificationDeadline(b).getTime() : b.discoveredAt.getTime() - a.discoveredAt.getTime()));

  return (
    <>
      <PageHeader
        title="Data breaches"
        description="Record incidents and track who needs to be notified and when."
        actions={
          <Link href="/breaches/new" className={buttonClass.primary}>
            <Plus size={16} /> Log a breach
          </Link>
        }
      />

      {rows.length === 0 ? (
        <EmptyState title="No breaches logged">
          When something goes wrong, such as a lost laptop, a message sent to the wrong group or a hacked account, log it here
          straight away. Enter the time you first became aware so Kinga can calculate the deadline for your role.
        </EmptyState>
      ) : (
        <ResponseList heading="Breach" receivedLabel="Became aware" placeholder="Search incidents or types" pendingLabel="Notification due"
          rows={rows.map(b => {
            const pending = b.status === "open" || b.status === "overdue";
            const deadline = notificationDeadline(b);
            return {
              href: "/breaches/" + b.id, title: b.title, subtitle: BREACH_KINDS[b.kind as BreachKind],
              received: formatDateTime(b.discoveredAt), badge: <BreachStatusBadge status={b.status} />,
              pending, overdue: b.status === "overdue",
              remaining: pending && <Countdown deadline={deadline.toISOString()} now={now.toISOString()} />,
              deadline: pending ? "Due " + formatDateTime(deadline) : b.closedAt ? "Closed " + formatDateTime(b.closedAt) : b.notifiedAt ? "Notified " + formatDateTime(b.notifiedAt) : "No notification required",
            };
          })}
        />
      )}
    </>
  );
}
