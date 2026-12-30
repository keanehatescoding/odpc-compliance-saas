import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { db } from "@/db";
import { memberships, users } from "@/db/schema";
import { requireOrgContext } from "@/lib/session";
import { ChangePasswordForm } from "./change-password-form";
import { SettingsForm } from "./settings-form";
import { YourData } from "./your-data";

export const metadata: Metadata = { title: "Settings" };

const SECTIONS = [
  ["organisation", "Organisation"],
  ["reminders", "Reminders"],
  ["privacy", "Privacy contact"],
  ["dpo", "Data protection officer"],
  ["password", "Password"],
  ["data", "Your data"],
  ["delete", "Delete"],
];

export default async function SettingsPage() {
  const { org, role } = await requireOrgContext();
  const owners = await db
    .select({ email: users.email })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.orgId, org.id), eq(memberships.role, "owner")));

  return (
    <>
      <PageHeader title="Settings" description="Keep your organisation's details, contacts and account up to date." />
      <div className="gap-10 lg:grid lg:grid-cols-[13rem_minmax(0,48rem)]">
        <nav aria-label="Settings sections" className="mb-6 self-start lg:sticky lg:top-6">
          <ul className="grid grid-cols-2 gap-x-3 rounded-xl border border-stone-200 bg-white p-2 lg:block">
            {SECTIONS.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-stone-700 hover:bg-brand-50 hover:text-brand-900">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 space-y-6">
        <SettingsForm org={org} canEdit={role !== "member"} ownerEmails={owners.map((o) => o.email)} />
        <ChangePasswordForm />
        <YourData orgName={org.name} role={role} />
        </div>
      </div>
    </>
  );
}
