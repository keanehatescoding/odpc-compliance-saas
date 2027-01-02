import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteSharing } from "@/app/actions/sharing";
import { RecordHistory } from "@/components/activity-list";
import { DeleteButton } from "@/components/delete-button";
import { BackLink, Card, cx, PageHeader, SharingStatusBadge } from "@/components/ui";
import { formatDate, todayInKenya } from "@/lib/dates";
import { getSharing, listActivities, listTransfers } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";
import { agreedLate, daysToSharingReview, SHARING_TEST, sharingGaps, sharingTransferGap, shownSharingStatus } from "@/lib/sharing";
import { isUuid } from "@/lib/uuid";
import { SharingForm } from "../sharing-form";

export const metadata: Metadata = { title: "Data sharing" };

export default async function SharingRecordPage({ params }: PageProps<"/sharing/[id]">) {
  const { id } = await params;
  const { org } = await requireOrgContext();
  const sharing = isUuid(id) ? await getSharing(org.id, id) : null;
  if (!sharing) notFound();

  const [activities, transfers] = await Promise.all([listActivities(org.id), listTransfers(org.id)]);
  const activity = activities.find((a) => a.id === sharing.activityId) ?? null;

  const today = todayInKenya();
  const status = shownSharingStatus(sharing, activity, transfers, today);
  const gaps = sharingGaps(sharing, activity, transfers);
  const reviewIn = daysToSharingReview(sharing, today);

  return (
    <>
      <BackLink href="/sharing">Data sharing</BackLink>
      <PageHeader title={sharing.recipient} actions={<DeleteButton action={deleteSharing.bind(null, sharing.id)} />} />

      <Card className={cx("mb-6 max-w-3xl", (status === "review_due" || status === "no_agreement") && "border-amber-300 bg-amber-50")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SharingStatusBadge status={status} />
          {activity && (
            <p className="text-sm text-stone-700">
              Part of{" "}
              <Link href={`/ropa/${activity.id}`} className="font-medium hover:underline">
                {activity.name}
              </Link>
            </p>
          )}
        </div>
        {status === "review_due" && (
          <p className="mt-3 text-sm text-stone-700">
            This was due for review on <strong>{formatDate(sharing.reviewOn)}</strong>. Check the data, the purpose and the
            safeguards are still as described, then set the next review date.
          </p>
        )}
        {status === "complete" && reviewIn !== null && (
          <p className="mt-3 text-sm text-stone-700">
            Next review on {formatDate(sharing.reviewOn)}, in {reviewIn} {reviewIn === 1 ? "day" : "days"}.
          </p>
        )}
        {gaps.length > 0 && (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-stone-700">
            {gaps.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        )}
        {activity && sharingTransferGap(sharing, activity, transfers) && (
          <p className="mt-3 text-sm">
            <Link href={activity.crossBorder ? `/transfers/new?activity=${activity.id}` : `/ropa/${activity.id}`} className="font-medium hover:underline">
              {activity.crossBorder ? "Record the transfer" : `Open ${activity.name}`}
            </Link>
          </p>
        )}
        {agreedLate(sharing) && (
          <p className="mt-3 text-sm text-stone-700">
            Sharing began on {formatDate(sharing.startedOn)}, before the agreement was signed on{" "}
            {formatDate(sharing.agreementSignedOn)}. Regulation 21(4) asks for the agreement first. Note the reason below.
          </p>
        )}
        {sharing.legalDuty && (
          <p className="mt-3 text-sm text-stone-700">
            Kinga doesn&apos;t ask for an agreement or a written request here, because a law requires the sharing. Regulation 21
            doesn&apos;t say so itself, so check with a lawyer if you&apos;re unsure. Share only what that law asks for.
          </p>
        )}
        <details className="mt-3 text-sm text-stone-700">
          <summary className="cursor-pointer font-medium">What an agreement or request should cover</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {SHARING_TEST.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-stone-600">
            A checklist, not legal advice. Regulation 21(6) names the purpose, how long data is kept and proof of safeguards. The
            rest is good practice. Have a lawyer review the agreement.
          </p>
        </details>
      </Card>

      <SharingForm sharing={sharing} activities={activities.map((a) => ({ id: a.id, name: a.name }))} />
      <RecordHistory orgId={org.id} subjectId={sharing.id} />
    </>
  );
}
