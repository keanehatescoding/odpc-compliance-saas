import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, Card, EmptyState, PageHeader, SharingStatusBadge } from "@/components/ui";
import { formatDate, todayInKenya } from "@/lib/dates";
import { listActivities, listSharing, listTransfers } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";
import { SHARING_DIRECTIONS, SHARING_FREQUENCY_SHORT, shownSharingStatus, type SharingDirection, type SharingFrequency } from "@/lib/sharing";

export const metadata: Metadata = { title: "Data sharing" };

export default async function SharingPage() {
  const { org } = await requireOrgContext();
  const today = todayInKenya();
  const [sharing, activities, transfers] = await Promise.all([listSharing(org.id), listActivities(org.id), listTransfers(org.id)]);
  const activityById = new Map(activities.map((a) => [a.id, a]));

  return (
    <>
      <PageHeader
        title="Data sharing"
        description="Other organisations you share personal data with, which use it for their own purposes. Regulation 21 asks for an agreement before any routine sharing starts, and for requests to be made in writing."
        actions={
          <Link href="/sharing/new" className={buttonClass.primary}>
            Add data sharing
          </Link>
        }
      />

      {sharing.length === 0 ? (
        <EmptyState title="No data sharing">
          Add each organisation that gets personal data from you, or gives you some, and decides for itself how to use it:
          another school or clinic, an insurer, a sports association, a donor, a government office. A supplier that only
          works on your instructions is a <Link href="/processors" className="font-medium hover:underline">processor</Link>,
          and sharing between your own departments doesn&apos;t count.
        </EmptyState>
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs text-stone-600 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Organisation</th>
                <th className="px-4 py-3 font-medium">Direction</th>
                <th className="px-4 py-3 font-medium">How often</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {sharing.map((s) => (
                <tr key={s.id} className="align-top hover:bg-stone-50">
                  <td className="px-4 py-3">
                    <Link href={`/sharing/${s.id}`} className="font-medium hover:underline">
                      {s.recipient}
                    </Link>
                    <p className="mt-0.5 text-stone-600">
                      {s.activityId ? activityById.get(s.activityId)?.name : "Not linked to a processing activity"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-stone-700">{SHARING_DIRECTIONS[s.direction as SharingDirection]}</td>
                  <td className="px-4 py-3 text-stone-700">
                    {SHARING_FREQUENCY_SHORT[s.frequency as SharingFrequency]}
                    {s.legalDuty && <p className="mt-0.5 text-xs text-stone-600">Required by law</p>}
                  </td>
                  <td className="px-4 py-3">
                    <SharingStatusBadge status={shownSharingStatus(s, activityById.get(s.activityId ?? "") ?? null, transfers, today)} />
                    {s.reviewOn && <p className="mt-1 text-xs text-stone-600">Review {formatDate(s.reviewOn)}</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
