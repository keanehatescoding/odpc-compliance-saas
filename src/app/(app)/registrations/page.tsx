import type { Metadata } from "next";
import { BadgeCheck, Paperclip, Plus } from "lucide-react";
import Link from "next/link";
import { buttonClass, Card, cx, EmptyState, PageHeader, ParticularChangeStatusBadge, Pill, StatusBadge } from "@/components/ui";
import { formatDate, todayInKenya } from "@/lib/dates";
import { ODPC_FEES, REGISTRATION_ROLES, formatKsh, type OrgSize, type RegistrationRole } from "@/lib/dpa";
import { daysToNotify, formatDaysLeft, notifiedLate, notifyBy, particularChangeStatus, roleLabel } from "@/lib/particulars";
import { listParticularChanges, listRegistrations } from "@/lib/queries";
import { daysUntilExpiry, registrationStatus, renewalFiled, STATUS_SEVERITY } from "@/lib/registration";
import { requireOrgContext } from "@/lib/session";

export const metadata: Metadata = { title: "ODPC registration" };

export default async function RegistrationsPage() {
  const { org } = await requireOrgContext();
  const today = todayInKenya();
  const [regs, changes] = await Promise.all([listRegistrations(org.id), listParticularChanges(org.id)]);
  regs.sort((a, b) => STATUS_SEVERITY[registrationStatus(b, today)] - STATUS_SEVERITY[registrationStatus(a, today)]);
  const registered = regs.some((r) => r.issuedOn);
  const fees = ODPC_FEES[org.size as OrgSize];

  return (
    <>
      <PageHeader
        title="ODPC registration"
        description="Track your applications, certificate files and renewal dates."
        actions={
          regs.length < 2 && (
            <Link href="/registrations/new" className={buttonClass.primary}>
              <Plus size={16} /> Add registration
            </Link>
          )
        }
      />

      {regs.length === 0 ? (
        <EmptyState title="No registrations yet">
          Add the certificate the ODPC issued you, or record the date you applied.
          <div className="mt-4">
            <Link href="/registrations/new" className={buttonClass.primary}>
              Add registration
            </Link>
          </div>
        </EmptyState>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {regs.map((r) => {
            const status = registrationStatus(r, today);
            const left = daysUntilExpiry(r, today);
            return (
              <Card key={r.id} className="flex min-w-0 flex-col wrap-anywhere">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight"><BadgeCheck size={19} className="text-brand-700" />{REGISTRATION_ROLES[r.role as RegistrationRole]}</h2>
                    <p className="text-sm text-stone-600">
                      {r.certificateNumber ? `Certificate ${r.certificateNumber}` : "No certificate number recorded"}
                    </p>
                  </div>
                  <StatusBadge status={status} />
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4 xl:grid-cols-2">
                  <Detail label="Applied" value={formatDate(r.appliedOn)} />
                  <Detail label="Issued" value={formatDate(r.issuedOn)} />
                  <Detail label="Expires" value={formatDate(r.expiresOn)} />
                  <Detail
                    label={left !== null && left < 0 ? "Overdue" : "Time left"}
                    value={left === null ? "Pending" : left === 0 ? "Due today" : Math.abs(left) + (Math.abs(left) === 1 ? " day" : " days")}
                    className={left !== null && left < 0 ? "text-red-700 font-semibold" : undefined}
                  />
                </dl>
                {renewalFiled(r) && (
                  <p className="mt-4 rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-900">
                    Renewal filed on {formatDate(r.appliedOn)}. Reminders are paused. Update the issue and expiry dates when the
                    new certificate arrives.
                  </p>
                )}
                {!renewalFiled(r) && (status === "renewal_due" || status === "expiring_soon" || status === "expired") && (
                  <p className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    Estimated renewal fee: {formatKsh(fees.renewal)}.{" "}
                    <Link href={`/registrations/${r.id}`} className="inline-block font-semibold underline">
                      Record renewal
                    </Link>
                  </p>
                )}
                {r.notes && <p className="mt-4 text-sm whitespace-pre-line text-stone-700">{r.notes}</p>}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
                  <Link href={`/registrations/${r.id}#certificates`} className={buttonClass.link + " inline-flex min-h-11 items-center gap-2"}><Paperclip size={16} />Certificate files</Link>
                  <Link href={`/registrations/${r.id}`} className={buttonClass.secondary}>Edit details</Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {(registered || changes.length > 0) && (
        <section className="mt-8">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-semibold">Changes to your registered particulars</h2>
              <p className="mt-1 max-w-2xl text-sm text-stone-600">
                When your name, contact details or the processing you registered changes, tell the Data Commissioner in writing
                within 14 days (regulation 15 of the Registration Regulations, 2021).
              </p>
            </div>
            <Link href="/registrations/changes/new" className={buttonClass.secondary}>
              Log a change
            </Link>
          </div>
          {changes.length === 0 ? (
            <Card className="text-sm text-stone-600">No changes to your registered details yet. If your business name, contact details or processing activities change, log it here — the ODPC must be told within 14 days.</Card>
          ) : (
            <Card className="divide-y divide-stone-200 p-0">
              {changes.map((c) => {
                const status = particularChangeStatus(c, today);
                return (
                  <Link key={c.id} href={`/registrations/changes/${c.id}`} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 hover:bg-stone-50">
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-sm font-medium text-stone-900">{c.description}</p>
                      <p className="mt-1 text-xs text-stone-600">
                        {formatDate(c.changedOn)} · {roleLabel(c.role)}
                        {status === "notified"
                          ? ` · notified ${formatDate(c.notifiedOn)}`
                          : ` · notify by ${formatDate(notifyBy(c))} (${formatDaysLeft(daysToNotify(c, today))})`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <ParticularChangeStatusBadge status={status} />
                      {notifiedLate(c) && <Pill tone="amber">Late</Pill>}
                    </div>
                  </Link>
                );
              })}
            </Card>
          )}
        </section>
      )}

      <Card className="mt-6 text-sm text-stone-700">
        <h2 className="font-semibold text-stone-900">Fees for your size band</h2>
        <p className="mt-2">
          Registration {formatKsh(fees.registration)} · Renewal {formatKsh(fees.renewal)}. These are indicative figures from the
          Registration Regulations, 2021. Confirm them on the ODPC portal before paying.
        </p>
      </Card>
    </>
  );
}

function Detail({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div>
      <dt className="text-stone-500">{label}</dt>
      <dd className={cx("font-medium tabular-nums", className)}>{value}</dd>
    </div>
  );
}
