"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { ChevronDown, Activity, BadgeCheck, BellRing, BookOpen, BriefcaseBusiness, Building2, ClipboardCheck, CreditCard, FileChartColumn, FileCheck, FileStack, Globe, GraduationCap, LayoutDashboard, ListChecks, LogOut, Menu, MessageSquare, Scale, Settings, ShieldAlert, Trash2, Users, X, type LucideIcon } from "lucide-react";
import { logout } from "@/app/actions/auth";
import { Logo } from "@/components/logo";

type Item = [string, string, LucideIcon];
const groups: [string, Item[]][] = [
  ["Workspace", [["dashboard","Dashboard",LayoutDashboard],["registrations","ODPC registration",BadgeCheck],["ropa","Processing records",FileStack],["report","Compliance report",FileChartColumn]]],
  ["Response", [["breaches","Data breaches",ShieldAlert],["requests","Data subject requests",MessageSquare],["complaints","ODPC complaints",BellRing]]],
  ["Data protection", [["consents","Consent records",FileCheck],["lia","Legitimate interests",Scale],["dpia","Impact assessments",ClipboardCheck],["processors","Processors",Building2],["transfers","Transfers outside Kenya",Globe],["disposals","Data disposal",Trash2],["training","Staff training",GraduationCap],["policies","Policies",BookOpen]]],
  ["Organisation", [["team","Team",Users],["activity","Activity",Activity],["services","Expert services",BriefcaseBusiness],["settings","Settings",Settings],["billing","Billing",CreditCard]]],
];

export function Sidebar({ name, email, org, resume }: { name: string; email: string; org: string; resume: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  const close = () => dialog.current?.close();
  const sidebar = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between px-5 py-6">
        <Logo href="/dashboard" />
        <button onClick={close} className="grid size-11 place-items-center lg:hidden" aria-label="Close menu"><X size={20} /></button>
      </div>
      <p className="mx-4 mb-3 flex items-center gap-2 rounded-lg bg-stone-100 p-3 text-sm font-semibold"><Building2 size={16} className="shrink-0" /><span className="truncate" title={org}>{org}</span></p>
      <nav aria-label="Workspace" className="min-h-0 flex-1 overflow-y-auto px-3 pb-5" onClick={e => { if ((e.target as Element).closest("a")) close(); }}>
        {resume && <Link className="flex min-h-11 items-center gap-3 px-3 text-sm font-semibold text-brand-700 hover:underline" href="/setup"><ListChecks size={18} /> Continue setup</Link>}
        {groups.map(([title, items]) => (
          <details key={title} className="group" open={title === "Workspace" || title === "Response" || items.some(([route]) => path.split("/")[1] === route)}>
            <summary className="mt-2 flex min-h-11 cursor-pointer list-none items-center justify-between px-3 text-[11px] font-bold tracking-widest text-stone-600 uppercase">{title}<ChevronDown size={15} className="-rotate-90 group-open:rotate-0" /></summary>
            {items.map(([route,label,Icon]) => (
              <Link key={route} href={"/"+route} aria-current={path.split("/")[1] === route ? "page" : undefined}
                className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-[13px] font-medium text-stone-600 hover:bg-stone-50 aria-[current=page]:bg-brand-50 aria-[current=page]:font-bold aria-[current=page]:text-brand-700 pointer-fine:min-h-10">
                <Icon size={17} strokeWidth={1.8} aria-hidden />{label}
              </Link>
            ))}
          </details>
        ))}
      </nav>
      <footer className="border-t border-stone-200 p-4">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{name}</p><p className="truncate text-xs text-stone-600">{email}</p></div>
          <form action={logout}><button aria-label="Sign out" title="Sign out" className="grid size-11 cursor-pointer place-items-center rounded-lg hover:bg-stone-100"><LogOut size={18} /></button></form>
        </div>
      </footer>
    </div>
  );
  return (
    <>
      <aside className="no-print sticky top-0 hidden h-dvh w-62 shrink-0 border-r border-stone-200 lg:block">{sidebar}</aside>
      <header className="no-print flex items-center justify-between border-b border-stone-200 bg-white px-4 py-3 lg:hidden">
        <Logo href="/dashboard" />
        <button className="grid size-11 place-items-center" aria-label="Open menu" onClick={() => dialog.current?.showModal()}><Menu /></button>
      </header>
      <dialog ref={dialog} aria-label="Navigation" className="no-print m-0 h-dvh max-h-none w-72 backdrop:bg-black/30" onClick={e => { if (e.target === e.currentTarget || (e.target as Element).closest("a")) close(); }}>{sidebar}</dialog>
    </>
  );
}
