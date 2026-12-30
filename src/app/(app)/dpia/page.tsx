import { Plus } from "lucide-react";
import { ProtectionRecords } from "@/components/protection-records";
import type { Metadata } from "next";
import Link from "next/link";
import { startDpia } from "@/app/actions/dpia";
import { SubmitButton } from "@/components/submit-button";
import { buttonClass, Card, DpiaStatusBadge, EmptyState, PageHeader, RiskLevelBadge } from "@/components/ui";
import { formatDate, todayInKenya } from "@/lib/dates";
import { DPIA_STATUS_LABEL, dpiaStatus, highestLevel, residualLevel } from "@/lib/dpia";
import { listActivities, listDpias, listOrgDpiaRisks } from "@/lib/queries";
import { dpiaRecommended, dpiaTriggers } from "@/lib/ropa";
import { requireOrgContext } from "@/lib/session";

export const metadata: Metadata = { title: "Impact assessments" };

export default async function DpiaListPage() {
  const { org } = await requireOrgContext();
  const today = todayInKenya();
  const [rows, risks, activities] = await Promise.all([listDpias(org.id), listOrgDpiaRisks(org.id), listActivities(org.id)]);

  const assessed = new Set(rows.map((r) => r.dpia.activityId));
  const outstanding = activities.filter((a) => dpiaRecommended(a) && !assessed.has(a.id));
  const dpias = rows.map(({ dpia, activityName }) => ({
    ...dpia,
    activityName,
    status: dpiaStatus(dpia, today),
    residual: highestLevel(risks.filter((r) => r.dpiaId === dpia.id).map(residualLevel)),
  }));

  return (
    <>
      <PageHeader
        title="Impact assessments"
        description="Identify high-risk processing and document how you reduce the risks in a data protection impact assessment (DPIA)."
        actions={
          <Link href="/dpia/new" className={buttonClass.primary}>
            <Plus size={16} aria-hidden />
            New DPIA
          </Link>
        }
      />

      {outstanding.length > 0 && (
        <Card className="mb-6 border-amber-200! bg-amber-50/60! shadow-none! wrap-anywhere">
          <h2 className="font-semibold">
            {outstanding.length === 1 ? "1 activity needs" : `${outstanding.length} activities need`} a DPIA
          </h2>
          <p className="text-sm text-stone-700">These processing activities were flagged as potentially high risk.</p>
          <ul className="mt-3 divide-y divide-amber-200">
            {outstanding.map((a) => (
              <li key={a.id} className="flex flex-col items-start gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <Link href={`/ropa/${a.id}`} className="font-medium hover:underline">
                    {a.name}
                  </Link>
                  <p className="text-sm text-stone-600">{dpiaTriggers(a).join(" · ")}</p>
                </div>
                <form action={startDpia} className="shrink-0">
                  <input type="hidden" name="activityId" value={a.id} />
                  <SubmitButton variant="secondary" pendingText="Starting…">
                    Start DPIA
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {dpias.length === 0 ? (
        <EmptyState title="No DPIAs yet">
          Start one from a flagged activity above, or from a template for new processing you are planning.
        </EmptyState>
      ) : (
        <ProtectionRecords
          title="Recorded assessments"
          placeholder="Search title or activity"
          columns={["Assessment", "Remaining risk", "Status"]}
          rows={dpias.map((d) => ({
            id: d.id,
            search: [d.title, d.activityName].filter(Boolean).join(" "),
            status: DPIA_STATUS_LABEL[d.status],
            cells: [
              <div key="0">
                <Link href={`/dpia/${d.id}`} className="font-bold text-brand-700 hover:underline">
                  {d.title}
                </Link>
                <p className="mt-0.5 text-stone-600">{d.activityName ?? "Not in the RoPA yet"}</p>
              </div>,
              <div key="1">
                {d.residual ? <RiskLevelBadge level={d.residual} /> : <span className="text-stone-500">—</span>}
              </div>,
              <div key="2">
                <DpiaStatusBadge status={d.status} />
                {d.reviewOn && d.status !== "draft" && (
                  <p className="mt-1 text-xs text-stone-600">Review by {formatDate(d.reviewOn)}</p>
                )}
              </div>,
            ],
          }))}
        />
      )}
    </>
  );
}
