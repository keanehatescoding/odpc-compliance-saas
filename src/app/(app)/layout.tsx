import Link from "next/link";
import { Sidebar } from "./sidebar";
import { needsSetup } from "@/lib/queries";
import { accessFor } from "@/lib/plans";
import { requireOrgContext } from "@/lib/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { user, org } = await requireOrgContext();
  const access = accessFor(org);
  return (
    <div className="min-h-screen bg-[#f6f8f7] lg:flex">
      <Sidebar name={user.name} email={user.email} org={org.name} resume={access.state !== "lapsed" && await needsSetup(org.id, user.id)} />
      <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-6 sm:px-8 sm:py-9">
        {access.state === "lapsed" ? (
          <p className="no-print mb-6 rounded-md bg-red-50 px-4 py-3 text-sm text-red-800">
            Your {org.paidUntil ? "subscription" : "free trial"} has ended, so records are read-only. Breaches, the team and
            settings still work.{" "}
            <Link href="/billing" className="font-medium underline">
              Pay to keep editing
            </Link>
          </p>
        ) : (
          access.daysLeft <= 7 && (
            <p className="no-print mb-6 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Your {access.state === "trial" ? "free trial" : "subscription"} ends in {access.daysLeft}{" "}
              {access.daysLeft === 1 ? "day" : "days"}.{" "}
              <Link href="/billing" className="font-medium underline">
                Go to billing
              </Link>
            </p>
          )
        )}
        {children}
      </main>
    </div>
  );
}
