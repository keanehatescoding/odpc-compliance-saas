"use client";

import Image from "next/image";
import { useState, useTransition, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, BadgeCheck, Check, CircleHelp, ClipboardList, Camera, Contact, FileHeart, GraduationCap, Users, ShoppingBag, CreditCard, Mail, Hotel, type LucideIcon, Clock, FilePlus2, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";
import { formatDate } from "@/lib/dates";
import { REGISTRATION_ROLES } from "@/lib/dpa";
import { setupRegistration, type Draft } from "@/lib/setup";
import { saveSetup } from "./actions";

const subscribe = () => () => {};
const stages = ["Welcome", "Registration", "Activities", "Review"];
const icons: Record<string, LucideIcon> = {
  "patient-records": FileHeart, "insurance-claims": CreditCard, "hr-payroll": Users,
  "student-records": GraduationCap, "school-fees": CreditCard, "guest-registration": Hotel,
  "customer-orders": ShoppingBag, cctv: Camera, marketing: Mail, "visitor-log": Contact,
};

const choices = [
  ["issued", "I have a certificate", BadgeCheck],
  ["pending", "I’ve applied and I’m waiting", Clock],
  ["none", "I haven’t registered yet", FilePlus2],
  ["unsure", "I’m not sure", CircleHelp],
] as const;
const input = "mt-2 block min-h-12 w-full min-w-0 rounded-lg border border-stone-300 bg-white px-3 text-base font-normal";
const option = "flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border border-stone-200 bg-white p-4 text-sm font-semibold hover:border-brand-600 has-checked:border-brand-600 has-checked:bg-brand-50";
const title = "text-3xl font-bold tracking-tight text-brand-900 sm:text-4xl";

type Props = {
  initial: Draft; orgId: string; org: string; sector: string; firstName: string; today: string;
  existing: { role: string; expiry: string | null; applied: string | null }[];
  activityCount: number;
  templates: { id: string; name: string; purpose: string }[];
};

export function Wizard({ initial, orgId, org, sector, firstName, today, existing, activityCount, templates }: Props) {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [d, setDraft] = useState(initial);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const issued = d.status === "issued";
  const review = d.step === 3;
  const selected = templates.filter(t => d.selected.includes(t.id));
  function update(change: Partial<Draft>) {
    setDraft({ ...d, ...change });
    setError("");
  }
  function go(step: number, skip = false) {
    if (!skip && step > d.step) {
      if (d.step === 1 && !existing.length) {
        const result = setupRegistration(d, today);
        if (result.error) return setError(result.error);
      }
      if (d.step === 2 && !activityCount && !selected.length && !d.other) return setError("Select an activity or choose Other.");
    }
    const next = { ...d, step: Math.min(step, 3) };
    start(async () => {
      const message = await saveSetup(orgId, next, skip ? "skip" : step === 4 ? "finish" : "save", existing.length > 0);
      if (message) return setError(message);
      update(next);
      window.scrollTo(0, 0);
      document.getElementById("setup-heading")?.focus({ preventScroll: true });
    });
  }
  function date(key: "issuedOn" | "expiresOn" | "appliedOn", label: string) {
    return <label className="min-w-0 text-sm font-semibold">{label}
      <input type="date" required name={key} className={input} max={key === "expiresOn" ? undefined : today}
        value={d[key]} onChange={e => update({ [key]: e.target.value })} />
    </label>;
  }
  const registration = existing.length ? existing.map(r => (
    <p key={r.role}>{r.role} · {r.expiry ? "Expiry " + formatDate(r.expiry) : r.applied ? "Applied " + formatDate(r.applied) : "No dates recorded"}</p>
  )) : <p>{choices.find(([id]) => id === d.status)?.[1]}{issued ? " · Expiry " + formatDate(d.expiresOn) : d.status === "pending" ? " · Applied " + formatDate(d.appliedOn) : ""}</p>;

  return (
    <div className="min-h-dvh bg-[#fcfaf3] text-brand-900">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Logo href="/dashboard" />
        <button disabled={!ready || busy} onClick={() => go(d.step, true)} className="min-h-11 cursor-pointer text-sm font-semibold text-brand-700 hover:underline">Skip for now</button>
      </header>
      <main className="mx-auto max-w-2xl px-5 pt-4 pb-16 sm:pt-8">
        <ol className="mb-10 grid grid-cols-4 gap-2">
          {stages.map((stage, i) => (
            <li key={stage} aria-current={i === d.step ? "step" : undefined}
              className={"border-t-4 pt-2 text-[11px] sm:text-sm " + (i <= d.step ? "border-brand-600 font-bold text-brand-700" : "border-stone-200 text-stone-600")}>
              {i < d.step && <Check aria-label="Completed" className="mr-1 hidden sm:inline" size={15} />}{stage}
            </li>
          ))}
        </ol>
        <form method="post" onSubmit={e => { e.preventDefault(); go(d.step + 1); }}>
          <fieldset disabled={!ready || busy} className="min-w-0 space-y-5">
            {d.step === 0 && <Image src="/team-goals.svg" alt="" width={951} height={428} unoptimized className="mx-auto mb-8 w-56" />}
            <h1 id="setup-heading" tabIndex={-1} className={title + " outline-none " + (d.step === 0 ? "text-center" : "")}>
              {["Welcome to Kinga, " + firstName, "Where are you with ODPC registration?", "How does " + org + " use personal data?", "Review your setup"][d.step]}
            </h1>
            {d.step === 0 && <div className="mx-auto max-w-md text-center leading-7 text-stone-600">
              <p>Let’s set up <strong>{org}</strong>. We’ll ask about your registration and help you choose records for your business.</p>
              <p className="mt-4 text-sm">You can skip any time and resume from the menu.</p>
            </div>}
            {d.step === 1 && (existing.length ? <div>{registration}<p className="mt-3">You can edit these records from the dashboard.</p></div> : <>
              <p className="text-stone-600">Choose the option that fits {org} today.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {choices.map(([status, text, Icon]) => <label key={status} className={option}>
                  <Icon size={21} className="shrink-0 text-brand-700" /><span className="flex-1">{text}</span>
                  <input type="radio" className="size-4 accent-brand-700" name="status" checked={d.status === status} onChange={() => update({ status })} />
                </label>)}
              </div>
              {(issued || d.status === "pending") && <div className="grid gap-4 rounded-xl border border-stone-200 bg-white p-5">
                <label className="text-sm font-semibold">Role on your {issued ? "certificate" : "application"}
                  <select name="role" required className={input} value={d.role} onChange={e => update({ role: e.target.value as Draft["role"] })}>
                    <option value="">Choose a role</option>
                    {Object.entries(REGISTRATION_ROLES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </label>
                <p className="text-sm text-stone-600">A controller decides how data is used. A processor handles it for someone else. You can add a second role later.</p>
                {issued ? <>
                  <label className="text-sm font-semibold">Certificate number (optional)<input name="certificateNumber" className={input} maxLength={100} value={d.certificateNumber} onChange={e => update({ certificateNumber: e.target.value })} /></label>
                  <div className="grid gap-4 sm:grid-cols-2">{date("issuedOn", "Issue date")}{date("expiresOn", "Expiry date")}</div>
                </> : date("appliedOn", "Application date")}
              </div>}
              {(d.status === "none" || d.status === "unsure") && <p className="text-sm leading-6">You can start with your processing records. Check your registration status with the ODPC and add your certificate later.</p>}
            </>)}
            {d.step === 2 && <>
              <p className="text-stone-600">Select all that apply. These examples are for {sector.toLowerCase()}. You can edit each template after setup.</p>
              {activityCount > 0 && <p className="text-sm">Existing records kept: {activityCount}</p>}
              <div className="grid gap-3">
                {templates.map(t => {
                  const Icon = icons[t.id] ?? ClipboardList;
                  return <label key={t.id} className={option}>
                  <Icon size={20} className="shrink-0 text-brand-700" aria-hidden />
                  <input type="checkbox" name="templateId" value={t.id} className="order-last ml-auto size-5 shrink-0 accent-brand-700" checked={d.selected.includes(t.id)}
                    onChange={e => update({ selected: e.target.checked ? [...d.selected, t.id] : d.selected.filter(id => id !== t.id) })} />
                  <span>{t.name}<span className="mt-1 block font-normal text-stone-600">{t.purpose}</span></span>
                </label>;
                })}
                <label className={option}><input type="checkbox" className="size-5 accent-brand-700" checked={d.other} onChange={e => update({ other: e.target.checked })} />Other — write my own activity after setup</label>
              </div>
            </>}
            {review && <>
              <p>{org} · {sector}</p>
              <div className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white px-5 text-sm leading-6">
                <div className="py-5"><h2 className="mb-2 flex items-center gap-2 font-bold"><ShieldCheck size={18} />Registration</h2>
                  {registration}
                  {!existing.length && (issued || d.status === "pending") && <p>{REGISTRATION_ROLES[d.role as keyof typeof REGISTRATION_ROLES]}{issued && d.certificateNumber && " · " + d.certificateNumber}</p>}
                  <p className="mt-2 text-stone-600">{existing.some(r => r.expiry) || (!existing.length && issued) ? "Kinga uses the expiry date for renewal emails. Check it against your certificate." : "Add your certificate later to start renewal reminders."}</p>
                </div>
                <div className="py-5"><h2 className="mb-2 flex items-center gap-2 font-bold"><ClipboardList size={18} />Processing records</h2>
                  {activityCount > 0 && <p>Existing records kept: {activityCount}</p>}
                  {selected.map(t => <p key={t.id}>{t.name}</p>)}
                  {d.other && <p>Custom activity to write after setup</p>}
                  <p className="mt-2 text-stone-600">After saving, review each template and correct any details that don’t match your business.</p>
                </div>
              </div>
            </>}
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <div className={"flex items-center gap-3 pt-4 " + (d.step ? "justify-between" : "justify-center")}>
              {d.step > 0 && <button type="button" onClick={() => go(d.step - 1)} className="flex min-h-12 cursor-pointer items-center gap-2 text-sm font-semibold"><ArrowLeft size={17} />Back</button>}
              <button type="submit" className="flex min-h-12 cursor-pointer items-center gap-3 rounded-full bg-brand-700 px-6 text-sm font-bold text-white hover:bg-brand-900 disabled:opacity-60">
                {busy ? "Saving…" : ["Get started", "Continue", "Review setup", "Finish setup"][d.step]}<ArrowRight size={17} />
              </button>
            </div>
          </fieldset>
        </form>
      </main>
    </div>
  );
}
