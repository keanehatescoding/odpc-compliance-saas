import { Plus } from "lucide-react";
import { ProtectionRecords } from "@/components/protection-records";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, Card, EmptyState, PageHeader, PolicyStatusBadge } from "@/components/ui";
import { formatDate, todayInKenya } from "@/lib/dates";
import { POLICY_STATUS_LABEL, missingKinds, POLICY_KINDS, policyStatus, type PolicyKind } from "@/lib/policy";
import { listPolicies } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";

export const metadata: Metadata = { title: "Policies" };

export default async function PoliciesPage() {
  const { org } = await requireOrgContext();
  const today = todayInKenya();
  const policies = await listPolicies(org.id);
  const rows = policies.map((p) => ({ ...p, status: policyStatus(p, today) }));
  const missing = missingKinds(policies);

  return (
    <>
      <PageHeader
        title="Policies"
        description="Track policy versions, approvals, owners and review dates."
        actions={
          <Link href="/policies/new" className={buttonClass.primary}>
            <Plus size={16} aria-hidden />
            Add a policy
          </Link>
        }
      />

      {rows.length === 0 ? (
        <EmptyState title="No policies recorded">
          Start with your data protection policy. Add each document you have, even one still in draft, and say where it
          is kept. Kinga records the document and doesn&apos;t hold it.
        </EmptyState>
      ) : (
        <ProtectionRecords
          title="Policy register"
          placeholder="Search title or owner"
          columns={["Policy", "Responsible", "Approved", "Review", "Status"]}
          rows={rows.map((p) => ({
            id: p.id,
            search: [p.title, p.owner, POLICY_KINDS[p.kind as PolicyKind]].filter(Boolean).join(" "),
            status: POLICY_STATUS_LABEL[p.status],
            cells: [
              <div key="0">
                <Link href={`/policies/${p.id}`} className="font-bold text-brand-700 hover:underline">
                  {p.title}
                </Link>
                <p className="mt-0.5 text-stone-600">
                  {POLICY_KINDS[p.kind as PolicyKind]}
                  {p.version && <> · Version {p.version}</>}
                </p>
              </div>,
              <div key="1">
                {p.owner || <span className="text-stone-500">—</span>}
              </div>,
              <div key="2">
                {formatDate(p.approvedOn)}
              </div>,
              <div key="3">
                {formatDate(p.reviewOn)}
              </div>,
              <div key="4">
                <PolicyStatusBadge status={p.status} />
              </div>,
            ],
          }))}
        />
      )}

      {missing.length > 0 && (
        <>
          <h2 className="mt-10 mb-1 text-lg font-semibold">Not on record yet</h2>
          <p className="mb-4 max-w-2xl text-sm text-stone-600">
            Documents an organisation that handles personal data usually has. One document can cover several of these: if
            yours does, record it once under the kind that fits best.
          </p>
          <Card className="max-w-3xl">
            <ul className="divide-y divide-stone-100">
              {missing.map((k) => (
                <li key={k} className="flex items-center justify-between gap-4 py-1 text-sm">
                  <span>{POLICY_KINDS[k]}</span>
                  <Link href={`/policies/new?kind=${k}`} className="inline-flex min-h-11 shrink-0 items-center font-medium text-brand-700 hover:underline">
                    Add it
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </>
  );
}
