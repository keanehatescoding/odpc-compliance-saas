import { Plus } from "lucide-react";
import { ProtectionRecords } from "@/components/protection-records";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, EmptyState, PageHeader, TrainingStatusBadge } from "@/components/ui";
import { formatDate, todayInKenya } from "@/lib/dates";
import { listTrainingSessions } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";
import { TRAINING_STATUS_LABEL, refreshedIds, trainingStatus } from "@/lib/training";

export const metadata: Metadata = { title: "Staff training" };

export default async function TrainingPage() {
  const { org } = await requireOrgContext();
  const today = todayInKenya();
  const sessions = await listTrainingSessions(org.id);
  const refreshed = refreshedIds(sessions);
  const rows = sessions.map((s) => ({ ...s, status: trainingStatus(s, refreshed, today) }));

  return (
    <>
      <PageHeader
        title="Staff training"
        description="Record attendance and see which teams need refresher training."
        actions={
          <Link href="/training/new" className={buttonClass.primary}>
            <Plus size={16} aria-hidden />
            Record a session
          </Link>
        }
      />

      {rows.length === 0 ? (
        <EmptyState title="No training recorded">
          Record each session once it has been held: an induction talk for new staff, a workshop from a law firm, a
          briefing at a staff meeting. Count who came and keep the attendance register somewhere you can find it.
        </EmptyState>
      ) : (
        <ProtectionRecords
          title="Training sessions"
          placeholder="Search session or audience"
          columns={["Session", "Held", "Attended", "Refresher"]}
          rows={rows.map((s) => ({
            id: s.id,
            search: [s.title, s.audience].filter(Boolean).join(" "),
            status: TRAINING_STATUS_LABEL[s.status],
            cells: [
              <div key="0">
                <Link href={`/training/${s.id}`} className="font-bold text-brand-700 hover:underline">
                  {s.title}
                </Link>
                <p className="mt-0.5 line-clamp-2 text-stone-600">{s.audience}</p>
              </div>,
              <div key="1">
                {formatDate(s.heldOn)}
              </div>,
              <div key="2">
                {s.attendeeCount ?? "—"}
              </div>,
              <div key="3">
                <TrainingStatusBadge status={s.status} />
                {s.status !== "refreshed" && s.refresherOn && (
                  <p className="mt-1 text-xs text-stone-600">
                    {s.status === "refresher_due" ? "Was due" : "Due"} {formatDate(s.refresherOn)}
                  </p>
                )}
              </div>,
            ],
          }))}
        />
      )}
    </>
  );
}
