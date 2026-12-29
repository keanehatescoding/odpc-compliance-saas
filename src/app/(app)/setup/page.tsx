import Link from "next/link";
import { addTemplates } from "@/app/actions/ropa";
import { SubmitButton } from "@/components/submit-button";
import { BackLink, buttonClass, Card, PageHeader } from "@/components/ui";
import { SECTORS, type Sector } from "@/lib/dpa";
import { listActivities, listRegistrations } from "@/lib/queries";
import { templatesForSector } from "@/lib/ropa";
import { requireActiveOrg } from "@/lib/session";
import { RegistrationForm } from "../registrations/registration-form";

export const metadata = { title: "Business setup" };

export default async function Setup({ searchParams }: PageProps<"/setup">) {
  const { org } = await requireActiveOrg();
  const [regs, activities, query] = await Promise.all([
    listRegistrations(org.id), listActivities(org.id), searchParams,
  ]);
  const sector = org.sector as Sector;
  const registered = regs.length > 0;
  const recorded = activities.length > 0;
  const showRegistration = !registered && (recorded || query.step !== "activities");
  const suggestions = templatesForSector(sector).sort((a, b) => Number(a.sectors === "all") - Number(b.sectors === "all"));

  return (
    <div className="max-w-2xl">
      <BackLink href="/dashboard">Return to dashboard</BackLink>
      <PageHeader title={org.name} description={SECTORS[sector]} />
      <ol className="mb-6 grid gap-2 text-sm sm:grid-cols-3">
        {[
          { label: "Business profile", done: true },
          { label: "Registration record", done: registered },
          { label: "Processing activities", done: recorded },
        ].map(({ label, done }, i) => (
          <li key={label} className={done ? "border-t-4 border-brand-600 pt-2 text-brand-800" : "border-t-4 border-stone-200 pt-2"}>
            {done ? "✓ " : (i + 1) + ". "}{label}
          </li>
        ))}
      </ol>
      {showRegistration ? (
        <>
          <h2 className="text-xl font-semibold">Where are you with ODPC registration?</h2>
          <p className="my-3 text-sm text-stone-700">
            Add your certificate dates for renewal reminders. If you’re waiting for a certificate, enter just your role and application date.
          </p>
          {!recorded && <Link href="/setup?step=activities" className="mb-5 inline-block text-sm font-semibold text-brand-800 underline">Skip for now and choose activities</Link>}
          <RegistrationForm setup />
        </>
      ) : !recorded ? (
        <Card>
          <form action={addTemplates}>
            <input type="hidden" name="setup" value="1" />
            <fieldset>
              <legend className="text-xl font-semibold">How do you use personal data?</legend>
              <p className="my-3 text-sm text-stone-700">Choose one activity to start your record of processing. Review the suggested details after saving and edit them to match your business.</p>
              {suggestions.map((t) => (
                <label key={t.id} className="flex cursor-pointer items-start gap-3 border-t border-stone-200 py-3 text-sm">
                  <input className="mt-1" type="radio" name="templateId" value={t.id} required />
                  <span><strong>{t.name}</strong><span className="block text-stone-600">{t.purpose}</span></span>
                </label>
              ))}
            </fieldset>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <SubmitButton pendingText="Adding…">Add and review activity</SubmitButton>
              <Link className={buttonClass.link} href="/ropa/new">Write my own</Link>
            </div>
          </form>
        </Card>
      ) : (
        <Card>
          <h2 className="text-xl font-semibold">Your first records are in place</h2>
          <p className="my-4 text-sm">Review your activities for accuracy and check the dashboard for outstanding tasks.</p>
          <Link className={buttonClass.primary} href="/dashboard">See next steps</Link>
        </Card>
      )}
    </div>
  );
}
