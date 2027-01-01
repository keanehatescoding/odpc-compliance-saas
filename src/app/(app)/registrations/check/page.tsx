import type { Metadata } from "next";
import { BackLink, PageHeader } from "@/components/ui";
import { todayInKenya } from "@/lib/dates";
import { savedCheck } from "@/lib/saved-registration-check";
import { requireOrgContext } from "@/lib/session";
import { SavedCheckForm } from "./saved-check-form";

export const metadata: Metadata = { title: "Do we need to register?" };

export default async function SavedRegistrationCheckPage() {
  const { org } = await requireOrgContext();
  const saved = savedCheck(org, todayInKenya())?.answers;
  return (
    <>
      <BackLink href="/registrations">Registrations</BackLink>
      <PageHeader
        title="Do we need to register?"
        description="Most organisations that hold personal data have to register with the ODPC. Some small ones don't. Kinga saves your answers, and won't ask you to register if you're exempt."
      />
      {/* The type starts filled in only on a repeat check: until someone has confirmed it here, it may be the default. */}
      <SavedCheckForm saved={saved && { ...saved, kind: org.kind, purposes: saved.purposes.length > 0 ? saved.purposes : ["none"] }} />
    </>
  );
}
