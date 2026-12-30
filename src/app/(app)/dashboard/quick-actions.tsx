"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { BadgeCheck, ChevronDown, FileStack, GraduationCap, MessageSquare, Plus, ShieldAlert } from "lucide-react";
import { buttonClass } from "@/components/ui";

const actions = [
  ["/breaches/new", "Log a breach", ShieldAlert],
  ["/requests/new", "Log a data request", MessageSquare],
  ["/registrations/new", "Add a registration", BadgeCheck],
  ["/ropa/new", "Add a processing record", FileStack],
  ["/training/new", "Record training", GraduationCap],
] as const;

/** A <details> menu that also closes on Escape, on an outside click and when focus leaves. */
export function QuickActions() {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const el = menu.current;
    if (!el) return;
    const outside = (e: Event) => { if (!el.contains(e.target as Node)) el.open = false; };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !el.open) return;
      el.open = false;
      el.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  return (
    <details ref={menu} className="group relative">
      <summary className={buttonClass.primary + " min-h-11 w-full cursor-pointer list-none [&::-webkit-details-marker]:hidden"}>
        <Plus size={17} aria-hidden />Add new
        <ChevronDown size={15} aria-hidden className="group-open:rotate-180" />
      </summary>
      <div className="absolute right-0 z-20 mt-2 grid w-64 rounded-xl border border-stone-200 bg-white p-2 text-sm font-medium shadow-lg">
        {actions.map(([href, label, Icon]) => (
          <Link key={href} href={href} onClick={() => { if (menu.current) menu.current.open = false; }}
            className="flex min-h-11 items-center gap-3 rounded-lg px-3 hover:bg-brand-50">
            <Icon size={17} aria-hidden className="shrink-0 text-brand-700" />{label}
          </Link>
        ))}
      </div>
    </details>
  );
}
