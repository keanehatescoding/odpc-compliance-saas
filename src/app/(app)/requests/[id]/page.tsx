import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { deleteSubjectRequest } from "@/app/actions/subject-requests";
import { RecordHistory } from "@/components/activity-list";
import { DeleteButton } from "@/components/delete-button";
import { BackLink, Card, cx, PageHeader, RequestStatusBadge } from "@/components/ui";
import { daysBetween, formatDate, todayInKenya } from "@/lib/dates";
import { getSubjectRequest, listActivities, listProcessors } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";
import {
  authorityUnrecorded,
  daysToRespond,
  formatDaysLeft,
  isOpen,
  kindInfo,
  liftedUntold,
  liftToldLate,
  requestStatus,
  respondedLate,
  restrictionInForce,
  responseDueOn,
  thirdPartiesOutstanding,
  type RequestOutcome,
} from "@/lib/subject-request";
import { isUuid } from "@/lib/uuid";
import { RequestForm } from "../request-form";

export const metadata: Metadata = { title: "Data subject request" };

export default async function RequestPage({ params }: PageProps<"/requests/[id]">) {
  const { id } = await params;
  const { org } = await requireOrgContext();
  const request = isUuid(id) ? await getSubjectRequest(org.id, id) : null;
  if (!request) notFound();

  const today = todayInKenya();
  const status = requestStatus(request, today);
  const info = kindInfo(request.kind);
  const due = formatDate(responseDueOn(request));
  const daysLeft = daysToRespond(request, today);
  const open = isOpen(status);
  const daysTaken = request.respondedOn ? daysBetween(request.receivedOn, request.respondedOn) : 0;
  // Who the organisation's own records say it shares data with, to check the answer about third parties against.
  const [processors, activities] = info.tellThirdParties ? await Promise.all([listProcessors(org.id), listActivities(org.id)]) : [[], []];
  const recipients = activities.filter((a) => a.recipients.trim()).map((a) => ({ activity: a.name, recipients: a.recipients }));

  return (
    <>
      <BackLink href="/requests">Data subject requests</BackLink>
      <PageHeader
        title={request.requesterName}
        description={`${info.label} · received ${formatDate(request.receivedOn)}`}
        actions={<DeleteButton action={deleteSubjectRequest.bind(null, request.id)} />}
      />

      <Card
        className={cx(
          "mb-6 max-w-3xl",
          status === "overdue" && "border-red-300 bg-red-50",
          status === "due_soon" && "border-orange-300 bg-orange-50",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <RequestStatusBadge status={status} />
          {open && daysLeft !== null && (
            <p className={cx("text-2xl font-semibold", status === "overdue" ? "text-red-800" : "text-stone-900")}>
              {formatDaysLeft(daysLeft)}
            </p>
          )}
        </div>
        <p className="mt-3 text-sm text-stone-700">
          {open && info.timing ? (
            info.timing
          ) : open ? (
            <>
              Respond by <strong>{due}</strong>, {info.days} days after you received it ({info.regulation} of the Data
              Protection (General) Regulations).
              {status === "overdue" && " The deadline has passed. Respond as soon as you can and record the date."}
            </>
          ) : (
            <>
              {{ completed: "Done", restricted: "Data restricted instead", declined: "Declined" }[status as RequestOutcome]} on {formatDate(request.respondedOn)}
              {info.days === null
                ? `, ${daysTaken} day${daysTaken === 1 ? "" : "s"} after you received it.`
                : respondedLate(request)
                  ? `, after the deadline of ${due}.`
                  : `, within the deadline of ${due}.`}
            </>
          )}
        </p>
        {open && info.guidance && <p className="mt-2 text-sm text-stone-700">{info.guidance}</p>}
        {open && (info.declineDays || info.declineNote) && (
          <p className="mt-2 text-sm text-stone-700">
            If you decline:{" "}
            {info.declineDays && `tell them in writing, with your reasons, within ${info.declineDays} days. `}
            {info.declineNote}
          </p>
        )}
        {open && info.restrictInstead && (
          <p className="mt-2 text-sm text-stone-700">
            If you need the data as evidence: don&apos;t {request.kind === "erasure" ? "delete" : "change"} it. Restrict its
            use instead and tell them so within a reasonable time (s.40(3) of the Data Protection Act).
          </p>
        )}
      </Card>

      {authorityUnrecorded(request) && (
        <Card className="mb-6 max-w-3xl border-orange-300 bg-orange-50">
          <p className="text-sm text-stone-700">
            <strong>May {request.representative} act for {request.requesterName}?</strong>{" "}
            {open
              ? "If you're not sure, you can hold the request until they show you proof (reg. 13(3) of the Data Protection (General) Regulations)."
              : "Nothing says what showed you that they could."}{" "}
            <a href="#who-asked" className="font-medium underline">
              Record what you saw below
            </a>
            .
          </p>
        </Card>
      )}

      {restrictionInForce(request) && (
        <Card className="mb-6 max-w-3xl border-amber-300 bg-amber-50">
          <p className="text-sm text-stone-700">
            <strong>This data is restricted.</strong> Apart from storing it, use it only with their consent, for a legal
            claim, to protect someone else&apos;s rights or for reasons of public interest (s.34(2)(a) of the Data
            Protection Act).{" "}
            {request.liftToldOn
              ? `${request.requesterName} was told on ${formatDate(request.liftToldOn)} that the restriction would be lifted. When you lift it,`
              : `Tell ${request.requesterName} before you lift the restriction, and`}{" "}
            <a href="#lifting" className="font-medium underline">
              record it below
            </a>
            .
          </p>
        </Card>
      )}
      {liftedUntold(request) && (
        <Card className="mb-6 max-w-3xl border-orange-300 bg-orange-50">
          <p className="text-sm text-stone-700">
            <strong>Has {request.requesterName} been told the restriction was lifted?</strong> They should have been told
            first (s.34(2)(b) of the Data Protection Act). Tell them now if not, and{" "}
            <a href="#lifting" className="font-medium underline">
              record the date below
            </a>
            .
          </p>
        </Card>
      )}
      {liftToldLate(request) && (
        <Card className="mb-6 max-w-3xl">
          <p className="text-sm text-stone-700">
            The restriction was lifted on {formatDate(request.liftedOn)}, before {request.requesterName} was told on{" "}
            {formatDate(request.liftToldOn)}. Next time, tell the person first (s.34(2)(b) of the Data Protection Act).
          </p>
        </Card>
      )}

      {thirdPartiesOutstanding(request) && (
        <Card className="mb-6 max-w-3xl border-orange-300 bg-orange-50">
          <p className="text-sm text-stone-700">
            <strong>Was this data shared with anyone?</strong> If so, tell them{" "}
            {request.outcome === "restricted"
              ? `they asked for ${info.tellThirdParties!.what === "erasure" ? "erasure" : "a correction"} and that it's restricted instead`
              : `about the ${info.tellThirdParties!.what}`}{" "}
            as soon as you can ({info.tellThirdParties!.provision}). Either way, record it in{" "}
            <a href="#third-parties" className="font-medium underline">
              Third parties
            </a>{" "}
            below.
          </p>
        </Card>
      )}

      <RequestForm request={request} sharedWith={{ processors: processors.map((p) => p.name), recipients }} />
      <RecordHistory orgId={org.id} subjectId={request.id} />
    </>
  );
}
