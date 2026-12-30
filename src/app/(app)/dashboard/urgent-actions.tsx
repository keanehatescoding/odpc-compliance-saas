import Link from "next/link";
import { ArrowRight, BadgeCheck, BellRing, CircleAlert, MessageSquare, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/components/ui";

const icons = { breach: ShieldAlert, registration: BadgeCheck, request: MessageSquare, complaint: BellRing };

export type UrgentAction = {
  key: string;
  kind: keyof typeof icons;
  href: string;
  title: string;
  detail: string;
  /** Time left or overdue. */
  timing: ReactNode;
  overdue: boolean;
  /** The button's words, e.g. "Open breach". */
  action: string;
};

/** Work with a legal deadline that has passed or is close. */
export function UrgentActions({ items, more }: { items: UrgentAction[]; more: number }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="urgent-heading" className="overflow-hidden rounded-xl border border-red-200 bg-white">
      <h2 id="urgent-heading" className="flex items-center gap-2 border-b border-red-100 bg-red-50 px-4 py-3 text-sm font-bold text-red-900 sm:px-5">
        <CircleAlert size={18} aria-hidden className="shrink-0" />Do these first
        <span className="font-medium max-sm:hidden">&middot; These have a legal deadline</span>
      </h2>
      <ul className="divide-y divide-stone-100">
        {items.map(({ key, kind, href, title, detail, timing, overdue, action }) => {
          const Icon = icons[kind];
          return (
            <li key={key}>
              <Link href={href} className="group flex gap-3 px-4 py-4 hover:bg-stone-50 sm:items-center sm:px-5">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-red-50 text-red-700"><Icon size={18} aria-hidden /></span>
                <span className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
                  <span className="min-w-0 flex-1 text-sm wrap-anywhere">
                    <span className="block leading-5 font-semibold">{title}</span>
                    <span className="mt-0.5 block leading-5 text-stone-600">{detail}</span>
                  </span>
                  <span className="flex items-center justify-between gap-5">
                    <span className={cx("text-sm font-semibold whitespace-nowrap tabular-nums", overdue ? "text-red-700" : "text-amber-800")}>{timing}</span>
                    <span className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 text-sm font-semibold whitespace-nowrap text-brand-700 group-hover:border-brand-600 sm:w-40">
                      {action}<ArrowRight size={15} aria-hidden />
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {more > 0 && (
        <Link href="/dashboard#tasks" className="flex min-h-11 items-center justify-center border-t border-stone-100 text-sm font-semibold text-brand-700 hover:underline">
          {more} more in your task list
        </Link>
      )}
    </section>
  );
}
