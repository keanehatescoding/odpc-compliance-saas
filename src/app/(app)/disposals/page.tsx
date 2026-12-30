import { Plus } from "lucide-react";
import { ProtectionRecords } from "@/components/protection-records";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, DisposalStatusBadge, EmptyState, PageHeader } from "@/components/ui";
import { formatDate, todayInKenya } from "@/lib/dates";
import { DISPOSAL_STATUS_LABEL,
  DISPOSAL_METHODS,
  DISPOSAL_REASONS,
  disposalStatus,
  latestRoundByActivity,
  type DisposalMethod,
  type DisposalReason,
} from "@/lib/disposal";
import { listActivities, listDisposals } from "@/lib/queries";
import { activityNextRound, describeRetention, retentionCutoff } from "@/lib/retention";
import { requireOrgContext } from "@/lib/session";

export const metadata: Metadata = { title: "Data disposal" };

export default async function DisposalsPage() {
  const { org } = await requireOrgContext();
  const today = todayInKenya();
  const [disposals, activities] = await Promise.all([listDisposals(org.id), listActivities(org.id)]);
  const lastRound = latestRoundByActivity(disposals);
  const activityName = new Map(activities.map((a) => [a.id, a.name]));
  const rows = disposals.map((d) => ({ ...d, status: disposalStatus(d, lastRound, today) }));
  const schedule = activities.map((a) => ({
    ...a,
    period: describeRetention(a),
    cutoff: retentionCutoff(a, today),
    next: activityNextRound(a, disposals, today),
  })).sort((a, b) => (a.next?.on ?? "9999").localeCompare(b.next?.on ?? "9999"));

  return (
    <>
      <PageHeader
        title="Data disposal"
        description="Track what you deleted, destroyed or anonymised and check when each activity needs another review."
        actions={
          <Link href="/disposals/new" className={buttonClass.primary}>
            <Plus size={16} aria-hidden />
            Record a disposal
          </Link>
        }
      />

      {schedule.length > 0 && (
        <Link href="#schedule" className="mb-4 inline-flex min-h-11 items-center rounded-lg bg-brand-100 px-4 text-sm font-semibold text-brand-900 hover:underline">
          Retention schedule ({schedule.filter(a => a.next?.due).length} due)
        </Link>
      )}
      {rows.length === 0 ? (
        <EmptyState title="No disposals recorded">
          Record each one once it is done: old files shredded, leavers&apos; accounts deleted, footage wiped. Say what
          went, how, and who approved it, and keep the proof somewhere you can find it.
        </EmptyState>
      ) : (
        <ProtectionRecords
          title="Disposal history"
          placeholder="Search records or activity"
          columns={["Data disposed of", "Date", "Why and how", "Records", "Next round"]}
          rows={rows.map((d) => ({
            id: d.id,
            search: [d.description, d.activityId && activityName.get(d.activityId), formatDate(d.disposedOn)].filter(Boolean).join(" "),
            status: DISPOSAL_STATUS_LABEL[d.status],
            cells: [
              <div key="0">
                <Link href={`/disposals/${d.id}`} className="font-bold text-brand-700 hover:underline">
                  {d.description}
                </Link>
                {d.activityId && <p className="mt-0.5 text-stone-600">{activityName.get(d.activityId)}</p>}
              </div>,
              <div key="1">
                {formatDate(d.disposedOn)}
              </div>,
              <div key="2">
                <p>{DISPOSAL_REASONS[d.reason as DisposalReason]}</p>
                <p className="mt-0.5 text-stone-600">{DISPOSAL_METHODS[d.method as DisposalMethod]}</p>
              </div>,
              <div key="3">
                {d.recordCount ?? "—"}
              </div>,
              <div key="4">
                {d.status === "next_due" ? (
                  <>
                    <DisposalStatusBadge status={d.status} />
                    <p className="mt-1 text-xs text-stone-600">Was due {formatDate(d.nextOn)}</p>
                  </>
                ) : d.nextOn && d.nextOn > today ? (
                  <span className="text-stone-700">{formatDate(d.nextOn)}</span>
                ) : (
                  <span className="text-stone-500">—</span>
                )}
              </div>,
            ],
          }))}
        />
      )}

      {activities.length > 0 && (
        <>
          <h2 id="schedule" className="mt-10 mb-1 scroll-mt-4 text-lg font-bold">Retention schedule</h2>
          <p className="mb-4 max-w-2xl text-sm text-stone-600">
            How long each activity in your Records of processing says it keeps personal data, and when to go through it
            again. Where the period is given as a length, Kinga shows where the line falls today and plans a round once
            the period has passed, or every year if that comes sooner. Erasure requests and withdrawn consent don&apos;t
            count as rounds.
          </p>
          <ProtectionRecords
          multipleLinks
          title="Scheduled reviews"
          placeholder="Search activity or retention"
          columns={["Activity", "Kept for", "Past its period", "Last round", "Next round", "Disposal"]}
          rows={schedule.map((a) => ({
            id: a.id,
            search: [a.name, a.retentionPeriod].filter(Boolean).join(" "),
            status: a.next?.due ? "Due now" : a.next ? "Upcoming" : "No date",
            cells: [
              <div key="0">
                <Link href={`/ropa/${a.id}`} className="font-bold text-brand-700 hover:underline">
                    {a.name}
                  </Link>
              </div>,
              <div key="1">
                <p>{a.retentionPeriod}</p>
                  {a.period && <p className="mt-0.5 text-xs text-stone-600">{a.period}</p>}
              </div>,
              <div key="2">
                {a.cutoff ? `From before ${formatDate(a.cutoff)}` : <span className="text-stone-500">No fixed length</span>}
              </div>,
              <div key="3">
                {lastRound.has(a.id) ? formatDate(lastRound.get(a.id)!) : <span className="text-stone-500">None yet</span>}
              </div>,
              <div key="4">
                {a.next?.due ? (
                    <>
                      <DisposalStatusBadge status="next_due" />
                      <p className="mt-1 text-xs text-stone-600">Was due {formatDate(a.next.on)}</p>
                    </>
                  ) : a.next ? (
                    <span className="text-stone-700">{formatDate(a.next.on)}</span>
                  ) : (
                    <span className="text-stone-500">—</span>
                  )}
              </div>,
              <div key="5">
                <Link href={`/disposals/new?activity=${a.id}`} className="font-medium text-brand-700 hover:underline" aria-label={`Record a disposal for ${a.name}`}>
                    Record
                  </Link>
              </div>,
            ],
          }))}
        />
        </>
      )}
    </>
  );
}
