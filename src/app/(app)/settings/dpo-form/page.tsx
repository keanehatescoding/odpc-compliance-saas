import type { Metadata } from "next";
import Link from "next/link";
import { PrintButton } from "@/components/print-button";
import { BackLink, Card, EmptyState } from "@/components/ui";
import { DPO_FORM_ADDRESS, DPO_FORM_EMAIL, dpoFormRows } from "@/lib/dpo";
import { listRegistrations } from "@/lib/queries";
import { requireOrgContext } from "@/lib/session";

export const metadata: Metadata = { title: "DPO contact form" };

/** The ODPC's DPO Contact Submission Form, filled in from Settings and the registrations, to print and send. */
export default async function DpoFormPage() {
  const { org } = await requireOrgContext();
  if (!org.dpoDesignated) {
    return (
      <>
        <BackLink href="/settings#dpo">Settings</BackLink>
        <EmptyState title="No data protection officer recorded">
          Say in{" "}
          <Link href="/settings#dpo" className="font-medium hover:underline">
            Settings
          </Link>{" "}
          that you have one, and who it is. This page then fills in the form that tells the ODPC how to reach them.
        </EmptyState>
      </>
    );
  }
  const rows = dpoFormRows(org, await listRegistrations(org.id));
  const missing = rows.filter((r) => !r.value);

  return (
    <div className="bg-white p-4 sm:p-8 print:p-0">
      <div className="no-print mb-6 flex items-center justify-between">
        <BackLink href="/settings#dpo">Settings</BackLink>
        <PrintButton />
      </div>

      <Card className="no-print mb-8 max-w-3xl border-amber-300 bg-amber-50 text-sm text-stone-700">
        <p>
          This follows the form in the ODPC&apos;s 2026 guidance note for data protection officers. Check it, then print it or save it as a PDF and send it
          to {DPO_FORM_EMAIL} or the address at the bottom. Kinga doesn&apos;t send it for you.
        </p>
        {missing.length > 0 && <p className="mt-2">Still to fill in: {missing.map((r) => r.label).join(", ")}. Add these in Settings or ODPC registration, or by hand.</p>}
        <p className="mt-2">
          Once it&apos;s sent, put the date in{" "}
          <Link href="/settings#dpo" className="font-medium hover:underline">
            Settings
          </Link>
          . The officer&apos;s contact details also have to be on your website; a shared address such as dpo@ is enough there.
        </p>
      </Card>

      <article className="max-w-3xl">
        <h1 className="mb-6 text-xl font-semibold">DPO Contact Submission Form</h1>
        <table className="w-full table-fixed border-collapse text-left text-sm">
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="break-inside-avoid">
                <th scope="row" className="w-2/5 border border-stone-400 wrap-anywhere px-3 py-3 align-top font-medium">
                  {r.label}
                </th>
                <td className="border border-stone-400 px-3 py-3 wrap-anywhere">{r.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-8 text-sm">
          <p>Submit to:</p>
          <p className="mt-2 font-medium">
            {DPO_FORM_ADDRESS.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </p>
          <p className="mt-2">Or by email: {DPO_FORM_EMAIL}</p>
        </div>
      </article>
    </div>
  );
}
