import { Plus } from "lucide-react";
import { ProtectionRecords } from "@/components/protection-records";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, Card, ConsentStatusBadge, EmptyState, PageHeader, Pill } from "@/components/ui";
import { CONSENT_STATUS_LABEL, activitiesWithoutConsent, CONSENT_METHODS, consentStatus, type ConsentMethod } from "@/lib/consent";
import { formatDate, todayInKenya } from "@/lib/dates";
import { listActivities, listConsentRecords } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";

export const metadata: Metadata = { title: "Consent records" };

export default async function ConsentsPage() {
  const { org } = await requireOrgContext();
  const today = todayInKenya();
  const [consents, activities] = await Promise.all([listConsentRecords(org.id), listActivities(org.id)]);
  const activityName = new Map(activities.map((a) => [a.id, a.name]));
  const uncovered = activitiesWithoutConsent(activities, consents);

  return (
    <>
      <PageHeader
        title="Consent records"
        description="Track how people agree, where you keep proof and how they can withdraw consent."
        actions={
          <Link href="/consents/new" className={buttonClass.primary}>
            <Plus size={16} aria-hidden />
            Add a consent record
          </Link>
        }
      />

      {uncovered.length > 0 && (
        <Card className="mb-6 border-amber-200! bg-amber-50/60! shadow-none! wrap-anywhere">
          <h2 className="font-semibold">Activities missing consent records</h2>
          <ul className="mt-2 divide-y divide-amber-200">
            {uncovered.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <Link href={`/ropa/${a.id}`} className="font-medium hover:underline">
                  {a.name}
                </Link>
                <Link href={`/consents/new?activity=${a.id}`} className={buttonClass.secondary}>
                  Record the consent
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {consents.length === 0 ? (
        <EmptyState title="No consent records">
          Think of everything you ask people to agree to before you use their data: marketing messages, photographs,
          newsletters, sharing with a partner, a loyalty scheme. Each one needs wording you can point to and proof you can
          find. Processing you do under a contract or because the law requires it doesn&apos;t need consent.
        </EmptyState>
      ) : (
        <ProtectionRecords
          title="Recorded consents"
          placeholder="Search consent or activity"
          columns={["Consent", "How it's given", "Status"]}
          rows={consents.map((c) => ({
            id: c.id,
            search: [c.name, c.activityId && activityName.get(c.activityId), CONSENT_METHODS[c.method as ConsentMethod]].filter(Boolean).join(" "),
            status: CONSENT_STATUS_LABEL[consentStatus(c, today)],
            cells: [
              <div key="0">
                <Link href={`/consents/${c.id}`} className="font-bold text-brand-700 hover:underline">
                  {c.name}
                </Link>
                <p className="mt-0.5 text-stone-600">
                  {c.activityId ? activityName.get(c.activityId) : "Not linked to a processing activity"}
                </p>
                {c.parental && (
                  <p className="mt-1">
                    <Pill>Parent or guardian</Pill>
                  </p>
                )}
              </div>,
              <div key="1">
                {CONSENT_METHODS[c.method as ConsentMethod]}
                {c.collection && <p className="mt-0.5 line-clamp-2 text-xs text-stone-600">{c.collection}</p>}
              </div>,
              <div key="2">
                <ConsentStatusBadge status={consentStatus(c, today)} />
                {c.reviewOn && <p className="mt-1 text-xs text-stone-600">Review {formatDate(c.reviewOn)}</p>}
              </div>,
            ],
          }))}
        />
      )}
    </>
  );
}
