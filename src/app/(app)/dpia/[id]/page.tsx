import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteDpia } from "@/app/actions/dpia";
import { RecordHistory } from "@/components/activity-list";
import { DeleteButton } from "@/components/delete-button";
import { BackLink, buttonClass, Card, cx, DpiaStatusBadge, FormMessage, PageHeader } from "@/components/ui";
import { addDays, formatDate, todayInKenya } from "@/lib/dates";
import { approvalBlockers, consultationRequired, dpiaStatus, ODPC_REVIEW_DAYS, odpcReview, reviewDatePassed, type RiskInput } from "@/lib/dpia";
import { getDpia, listActivities, listDpiaRisks } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";
import { formatDaysLeft } from "@/lib/subject-request";
import { isUuid } from "@/lib/uuid";
import { DpiaForm } from "../dpia-form";

export const metadata: Metadata = { title: "DPIA" };

export default async function DpiaPage({ params, searchParams }: PageProps<"/dpia/[id]">) {
  const { id } = await params;
  const saved = (await searchParams).saved === "1";
  const { org } = await requireOrgContext();
  const dpia = isUuid(id) ? await getDpia(org.id, id) : null;
  if (!dpia) notFound();
  const [risks, activities] = await Promise.all([listDpiaRisks(dpia.id), listActivities(org.id)]);

  const today = todayInKenya();
  const status = dpiaStatus(dpia, today);
  const overdue = reviewDatePassed(dpia, today);
  const blockers = approvalBlockers({ ...dpia, risks: risks as RiskInput[] });
  const consult = consultationRequired(risks);
  const review = odpcReview(dpia, today);
  // The ODPC's silence doesn't replace the organisation's own sign-off.
  // Nor does it cover risks the activity gained after the DPIA was sent.
  const signOff =
    status === "draft"
      ? ", but only once you have completed and approved this DPIA yourselves"
      : dpia.newRiskFactors.length > 0
        ? ", apart from what's new in the activity since: first check whether that means changing this DPIA and sending it again"
        : "";

  return (
    <>
      <BackLink href="/dpia">Impact assessments</BackLink>
      <PageHeader
        title={dpia.title}
        description="Data protection impact assessment"
        actions={
          <>
            <Link href={`/dpia/${dpia.id}/print`} className={buttonClass.secondary}>
              Print / PDF
            </Link>
            <DeleteButton action={deleteDpia.bind(null, dpia.id)} />
          </>
        }
      />

      {saved && (
        <div className="mb-4 max-w-3xl">
          <FormMessage tone="success" message="DPIA saved." />
        </div>
      )}

      <Card
        className={cx(
          "mb-6 max-w-3xl",
          status === "review_due" && "border-amber-300 bg-amber-50",
          consult && !dpia.odpcConsultedOn && "border-red-300 bg-red-50",
        )}
      >
        <DpiaStatusBadge status={status} />
        <p className="mt-3 text-sm text-stone-700">
          {status === "draft" ? (
            blockers.length === 0 ? (
              "Ready for sign-off. Record the approval date below."
            ) : (
              "To approve this DPIA:"
            )
          ) : (
            <>
              Approved by {dpia.approvedBy} on {formatDate(dpia.approvedOn)}.{" "}
              {dpia.reviewedOn && `Last reviewed on ${formatDate(dpia.reviewedOn)}. `}
              {overdue ? "Review was due" : "Review by"}{" "}
              {formatDate(dpia.reviewOn)}
              {overdue && ". Check it still reflects the processing, then record the review below"}.
            </>
          )}
        </p>
        {status === "draft" && blockers.length > 0 && (
          <ul className="mt-2 list-disc pl-5 text-sm text-stone-800">
            {blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        )}
        {dpia.newRiskFactors.length > 0 && (
          <div className="mt-3 text-sm text-stone-700">
            <p>
              The activity in your RoPA has new risk factors since this DPIA was {status === "draft" ? "started" : "last checked"}. Make
              sure it covers them, then confirm that under sign-off below:
            </p>
            <ul className="mt-2 list-disc pl-5 text-stone-800">
              {dpia.newRiskFactors.map((factor) => (
                <li key={factor}>{factor}</li>
              ))}
            </ul>
          </div>
        )}
        {consult && !review && (
          <p className="mt-3 text-sm text-stone-700">
            High risk remains after mitigation. Section 31 requires you to consult the ODPC before the processing starts, unless
            further measures bring the risk down. Send it this DPIA, then record the date below.
          </p>
        )}
        {review && (
          <p className="mt-3 text-sm text-stone-700">
            {consult && "High risk remains after mitigation. "}Sent to the ODPC on {formatDate(dpia.odpcConsultedOn)}.{" "}
            {review.state === "waiting" &&
              `It has until ${formatDate(review.lastDay)} to reply (${formatDaysLeft(review.daysLeft)}). If you hear nothing by then, the ODPC is taken to have approved the DPIA (reg. 52(3)) and the processing can start from ${formatDate(addDays(review.lastDay, 1))}${signOff}. If it replies, record that below.`}
            {review.state === "no_reply" &&
              `The ${ODPC_REVIEW_DAYS} days ended on ${formatDate(review.lastDay)} with no reply recorded, so the ODPC is taken to have approved the DPIA (reg. 52(3)) and the processing can start${signOff}. If the ODPC did reply, record that below.`}
            {review.state === "replied" &&
              `It replied on ${formatDate(review.repliedOn)}. Make any changes it recommends before the processing starts (reg. 52(2)).`}
          </p>
        )}
      </Card>

      <DpiaForm dpia={dpia} risks={risks} activities={activities.map(({ id, name }) => ({ id, name }))} />
      <RecordHistory orgId={org.id} subjectId={dpia.id} />
    </>
  );
}
