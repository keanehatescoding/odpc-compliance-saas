import { Plus } from "lucide-react";
import { ProtectionRecords } from "@/components/protection-records";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, Card, EmptyState, PageHeader, TransferStatusBadge } from "@/components/ui";
import { formatDate, todayInKenya } from "@/lib/dates";
import { listActivities, listTransfers } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";
import { TRANSFER_STATUS_LABEL, activitiesWithoutTransfer, TRANSFER_BASES, transferStatus, type TransferBasis } from "@/lib/transfer";

export const metadata: Metadata = { title: "Transfers outside Kenya" };

export default async function TransfersPage() {
  const { org } = await requireOrgContext();
  const today = todayInKenya();
  const [transfers, activities] = await Promise.all([listTransfers(org.id), listActivities(org.id)]);
  const activityName = new Map(activities.map((a) => [a.id, a.name]));
  const uncovered = activitiesWithoutTransfer(activities, transfers);

  return (
    <>
      <PageHeader
        title="Transfers outside Kenya"
        description="Record who receives personal data abroad, where it goes and what safeguards apply."
        actions={
          <Link href="/transfers/new" className={buttonClass.primary}>
            <Plus size={16} aria-hidden />
            Add a transfer
          </Link>
        }
      />

      {uncovered.length > 0 && (
        <Card className="mb-6 border-amber-200! bg-amber-50/60! shadow-none! wrap-anywhere">
          <h2 className="font-semibold">Activities missing transfer records</h2>
          <ul className="mt-2 divide-y divide-amber-200">
            {uncovered.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>
                  <Link href={`/ropa/${a.id}`} className="font-medium hover:underline">
                    {a.name}
                  </Link>
                  {a.transferCountries && <span className="text-stone-600"> · {a.transferCountries}</span>}
                </span>
                <Link href={`/transfers/new?activity=${a.id}`} className={buttonClass.secondary}>
                  Record it
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {transfers.length === 0 ? (
        <EmptyState title="No transfers">
          Personal data leaves Kenya more often than it seems: email and file storage hosted abroad, a school or clinic
          system in the cloud, a bulk SMS or newsletter service, a payroll provider, a parent company. Each needs something
          that makes it lawful.
        </EmptyState>
      ) : (
        <ProtectionRecords
          title="Transfers"
          placeholder="Search recipient or country"
          columns={["Recipient", "Countries", "Relies on", "Status"]}
          rows={transfers.map((t) => ({
            id: t.id,
            search: [t.recipient, t.countries, t.activityId && activityName.get(t.activityId)].filter(Boolean).join(" "),
            status: TRANSFER_STATUS_LABEL[transferStatus(t, today)],
            cells: [
              <div key="0">
                <Link href={`/transfers/${t.id}`} className="font-bold text-brand-700 hover:underline">
                  {t.recipient}
                </Link>
                <p className="mt-0.5 text-stone-600">
                  {t.activityId ? activityName.get(t.activityId) : "Not linked to a processing activity"}
                </p>
              </div>,
              <div key="1">
                {t.countries || "—"}
              </div>,
              <div key="2">
                {TRANSFER_BASES[t.basis as TransferBasis]}
              </div>,
              <div key="3">
                <TransferStatusBadge status={transferStatus(t, today)} />
                {t.reviewOn && <p className="mt-1 text-xs text-stone-600">Review {formatDate(t.reviewOn)}</p>}
              </div>,
            ],
          }))}
        />
      )}
    </>
  );
}
