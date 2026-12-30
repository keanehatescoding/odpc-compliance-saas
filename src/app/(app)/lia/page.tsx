import { Plus } from "lucide-react";
import { ProtectionRecords } from "@/components/protection-records";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, Card, EmptyState, LiaStatusBadge, PageHeader } from "@/components/ui";
import { formatDate, todayInKenya } from "@/lib/dates";
import { LIA_STATUS_LABEL, activitiesWithoutAssessment, LIA_OUTCOMES, liaStatus, type LiaOutcome } from "@/lib/lia";
import { listActivities, listInterestAssessments } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";

export const metadata: Metadata = { title: "Legitimate interests" };

export default async function LiaListPage() {
  const { org } = await requireOrgContext();
  const today = todayInKenya();
  const [assessments, activities] = await Promise.all([listInterestAssessments(org.id), listActivities(org.id)]);
  const activityName = new Map(activities.map((a) => [a.id, a.name]));
  const uncovered = activitiesWithoutAssessment(activities, assessments);

  return (
    <>
      <PageHeader
        title="Legitimate interests"
        description="Show why you need personal data and how you weighed your interests against individual rights."
        actions={
          <Link href="/lia/new" className={buttonClass.primary}>
            <Plus size={16} aria-hidden />
            Add an assessment
          </Link>
        }
      />

      {uncovered.length > 0 && (
        <Card className="mb-6 border-amber-200! bg-amber-50/60! shadow-none! wrap-anywhere">
          <h2 className="font-semibold">Activities awaiting assessment</h2>
          <ul className="mt-2 divide-y divide-amber-200">
            {uncovered.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <Link href={`/ropa/${a.id}`} className="font-medium hover:underline">
                  {a.name}
                </Link>
                <Link href={`/lia/new?activity=${a.id}`} className={buttonClass.secondary}>
                  Assess it
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {assessments.length === 0 ? (
        <EmptyState title="No assessments">
          Think of what you do with personal data because it is useful to you, not because the person agreed, a contract
          needs it or the law requires it: CCTV, a visitor log, fraud checks, chasing debts, keeping a customer list. Each
          needs a reason that outweighs the effect on the people concerned.
        </EmptyState>
      ) : (
        <ProtectionRecords
          title="Assessments"
          placeholder="Search assessment or activity"
          columns={["Assessment", "Decision", "Status"]}
          rows={assessments.map((l) => ({
            id: l.id,
            search: [l.name, l.activityId && activityName.get(l.activityId), l.decidedBy].filter(Boolean).join(" "),
            status: LIA_STATUS_LABEL[liaStatus(l, today)],
            cells: [
              <div key="0">
                <Link href={`/lia/${l.id}`} className="font-bold text-brand-700 hover:underline">
                  {l.name}
                </Link>
                <p className="mt-0.5 text-stone-600">
                  {l.activityId ? activityName.get(l.activityId) : "Not linked to a processing activity"}
                </p>
              </div>,
              <div key="1">
                {LIA_OUTCOMES[l.outcome as LiaOutcome]}
                {l.decidedOn && (
                  <p className="mt-0.5 text-xs text-stone-600">
                    {l.decidedBy ? `${l.decidedBy}, ` : ""}
                    {formatDate(l.decidedOn)}
                  </p>
                )}
              </div>,
              <div key="2">
                <LiaStatusBadge status={liaStatus(l, today)} />
                {l.reviewOn && <p className="mt-1 text-xs text-stone-600">Review {formatDate(l.reviewOn)}</p>}
              </div>,
            ],
          }))}
        />
      )}
    </>
  );
}
