"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { FormState } from "@/lib/forms";

export function ProtectionFormActions({ sections = [], state, children }: {
  sections?: string[];
  state: FormState;
  children: ReactNode;
}) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!state?.errors && !state?.message) return;
    const form = bar.current?.closest("form");
    const first = form?.querySelector<HTMLElement>('[aria-invalid="true"]');
    const target = first ?? form?.querySelector<HTMLElement>('[role="alert"], [role="status"]') ?? form;
    target?.scrollIntoView({ block: "center" });
    first?.focus({ preventScroll: true });
  }, [state]);

  return (
    <div ref={bar} className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 bg-white px-3 py-3 shadow-[0_-4px_12px_#00000006] sm:rounded-t-xl sm:px-5">
      {sections.length > 0 && <select aria-label="Jump to form section" defaultValue=""
        className="min-h-11 min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-2 text-sm sm:max-w-xs"
        onChange={e => {
          const target = document.getElementById(e.target.value);
          target?.focus({ preventScroll: true });
          target?.scrollIntoView({ block: "start" });
          e.target.value = "";
        }}>
        <option value="" disabled>Jump to section</option>
        {sections.map((heading, i) => <option key={heading} value={"form-section-" + i}>{heading}</option>)}
      </select>}
      {children}
    </div>
  );
}
