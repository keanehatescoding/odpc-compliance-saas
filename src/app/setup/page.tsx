import Link from "next/link";
import { Logo } from "@/components/logo";
import { todayInKenya } from "@/lib/dates";
import { REGISTRATION_ROLES, SECTORS, type RegistrationRole, type Sector } from "@/lib/dpa";
import { getSetup, listActivities, listRegistrations } from "@/lib/queries";
import { templatesForSector } from "@/lib/ropa";
import { requireActiveOrg } from "@/lib/session";
import { blank, draftSchema } from "@/lib/setup";
import { Wizard } from "./wizard";

export const metadata = { title: "Business setup" };

export default async function Setup() {
  const { org, user } = await requireActiveOrg();
  const [regs, activities, saved] = await Promise.all([
    listRegistrations(org.id), listActivities(org.id), getSetup(org.id, user.id),
  ]);
  const sector = org.sector as Sector;
  const templates = templatesForSector(sector)
    .filter(t => !activities.some(a => a.templateId === t.id))
    .sort((a, b) => Number(a.sectors === "all") - Number(b.sectors === "all"))
    .map(({ id, name, purpose }) => ({ id, name, purpose }));
  const parsed = draftSchema.safeParse(saved?.draft);
  const draft = parsed.success ? parsed.data : { ...blank, step: regs.length ? 2 : activities.length ? 1 : 0 };
  draft.selected = draft.selected.filter(id => templates.some(t => t.id === id));
  if (draft.step === 3 && !draft.selected.length && !activities.length && !draft.other) draft.step = 2;
  if (saved?.finished || (!saved && regs.length && activities.length)) {
    return (
      <main className="mx-auto max-w-xl px-6 py-16">
        <Logo href="/dashboard" />
        <h1 className="mt-10 text-3xl font-bold">Setup complete for {org.name}</h1>
        <p className="my-6">You can edit your registrations and processing records from the dashboard.</p>
        <Link className="font-bold text-brand-700 underline" href="/dashboard">Go to dashboard</Link>
      </main>
    );
  }
  return <Wizard initial={draft} orgId={org.id} org={org.name} sector={SECTORS[sector]} firstName={user.name.trim().split(/\s+/)[0]}
    today={todayInKenya()} templates={templates} activityCount={activities.length}
    existing={regs.map(r => ({ role: REGISTRATION_ROLES[r.role as RegistrationRole], expiry: r.expiresOn, applied: r.appliedOn }))} />;
}
