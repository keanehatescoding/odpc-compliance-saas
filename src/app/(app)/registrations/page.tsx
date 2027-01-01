import type { Metadata } from "next";
import Link from "next/link";
import { CHECK_ANSWER, CheckAnswer } from "@/components/registration-check";
import { buttonClass, Card, cx, EmptyState, PageHeader, ParticularChangeStatusBadge, Pill, StatusBadge } from "@/components/ui";
import { formatDate, todayInKenya } from "@/lib/dates";
import { FEE_BANDS, ODPC_FEES, REGISTRATION_ROLES, feeBand, formatKsh, type RegistrationRole } from "@/lib/dpa";
import { daysToNotify, formatDaysLeft, notifiedLate, notifyBy, particularChangeStatus, roleLabel } from "@/lib/particulars";
import { listParticularChanges, listRegistrations } from "@/lib/queries";
import { daysUntilExpiry, registrationStatus, renewalFiled } from "@/lib/registration";
import { nothingFiled, savedCheck } from "@/lib/saved-registration-check";
import { requireOrgContext } from "@/lib/session";

export const metadata: Metadata = { title: "ODPC registration" };

export default async function RegistrationsPage() {
  const { org } = await requireOrgContext();
  const today = todayInKenya();
  const [regs, changes] = await Promise.all([listRegistrations(org.id), listParticularChanges(org.id)]);
  const registered = regs.some((r) => r.issuedOn);
  const check = savedCheck(org, today);
  const band = feeBand(org);
  const fees = ODPC_FEES[band];

  return (
    <>
      <PageHeader
        title="ODPC registration"
        description="Your data controller and processor certificates. Certificates are valid for 24 months, and reminders are emailed as expiry approaches."
        actions={
          regs.length < 2 && (
            <Link href="/registrations/new" className={buttonClass.primary}>
              Add registration
            </Link>
          )
        }
      />

      {check && (
        <div className={cx("mb-4 rounded-lg border p-5 text-sm text-stone-800", CHECK_ANSWER[check.result.outcome].tone)}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-stone-900">{CHECK_ANSWER[check.result.outcome].title}</h2>
              <p className="mt-1 text-xs text-stone-600">Registration check saved on {formatDate(check.checkedOn)}</p>
            </div>
            <Link href="/registrations/check" className={buttonClass.link}>
              Check again
            </Link>
          </div>
          {check.outOfDate && (
            <p className="mt-3 font-medium">This check is over a year old. Your income or staff may have changed, so check again.</p>
          )}
          {nothingFiled(regs.map((r) => registrationStatus(r, today))) && <CheckAnswer result={check.result} />}
          {check.result.band !== band && (
            <p className="mt-3">
              These answers put you in a different fee band ({FEE_BANDS[check.result.band].toLowerCase()}) from your size in Settings (
              {FEE_BANDS[band].toLowerCase()}). Update whichever is wrong.
            </p>
          )}
        </div>
      )}

      {regs.length === 0 && check ? null : regs.length === 0 ? (
        <EmptyState title="No registrations yet">
          Add the certificate the ODPC issued you, or record the date you applied. Some small organisations don&apos;t have to register.
          <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
            <Link href="/registrations/check" className={buttonClass.secondary}>
              Do I need to register?
            </Link>
            <Link href="/registrations/new" className={buttonClass.primary}>
              Add registration
            </Link>
          </div>
        </EmptyState>
      ) : (
        <div className="space-y-4">
          {regs.map((r) => {
            const status = registrationStatus(r, today);
            const left = daysUntilExpiry(r, today);
            return (
              <Card key={r.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{REGISTRATION_ROLES[r.role as RegistrationRole]}</h2>
                    <p className="text-sm text-stone-600">
                      {r.certificateNumber ? `Certificate ${r.certificateNumber}` : "No certificate number recorded"}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={status} />
                    <Link href={`/registrations/${r.id}`} className={buttonClass.link}>
                      Edit
                    </Link>
                  </div>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                  <Detail label="Applied" value={formatDate(r.appliedOn)} />
                  <Detail label="Issued" value={formatDate(r.issuedOn)} />
                  <Detail label="Expires" value={formatDate(r.expiresOn)} />
                  <Detail
                    label="Time left"
                    value={left === null ? "—" : left >= 0 ? `${left} days` : `Overdue by ${-left} days`}
                  />
                </dl>
                {renewalFiled(r) && (
                  <p className="mt-4 rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-900">
                    Renewal filed on {formatDate(r.appliedOn)}. Reminders are paused. Update the issue and expiry dates when the
                    new certificate arrives.
                  </p>
                )}
                {r.notes && <p className="mt-4 text-sm whitespace-pre-line text-stone-700">{r.notes}</p>}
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
            <Card className="text-sm text-stone-600">No changes logged. Kinga suggests one when you edit something the register describes.</Card>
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
        <h2 className="font-semibold text-stone-900">ODPC fees</h2>
        <p className="mt-2">
          {FEE_BANDS[band]}: registration {formatKsh(fees.registration)} · renewal {formatKsh(fees.renewal)} every two years, for each registration. These are
          indicative figures from the Registration Regulations, 2021. Confirm them on the ODPC portal before paying. If this isn&apos;t your band, change
          your type or size in <Link href="/settings" className="underline">Settings</Link>.
        </p>
      </Card>
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-stone-500">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}
