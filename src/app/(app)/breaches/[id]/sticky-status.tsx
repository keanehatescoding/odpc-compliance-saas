"use client";

import { useEffect, useRef, useState } from "react";
import { Countdown } from "@/components/countdown";
import { BreachStatusBadge } from "@/components/ui";
import type { BreachStatus } from "@/lib/breach";

export function StickyStatus({
  status,
  deadline,
  now,
}: {
  status: BreachStatus;
  deadline: string;
  now: string;
}) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  const running = status === "open" || status === "overdue";

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !running) return;
    const observer = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting), { threshold: 0 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [running]);

  if (!running) return null;

  const urgent = status === "overdue";

  return (
    <>
      <div ref={sentinelRef} className="h-0" aria-hidden />
      {stuck && (
        <div
          className={`fixed top-0 right-0 left-0 z-30 flex items-center justify-between border-b px-4 py-2 shadow-sm backdrop-blur sm:left-[248px] ${
            urgent ? "border-red-200 bg-red-50/95" : "border-orange-200 bg-orange-50/95"
          }`}
        >
          <BreachStatusBadge status={status} />
          <p className={`text-lg font-semibold ${urgent ? "text-red-800" : "text-orange-900"}`}>
            <Countdown deadline={deadline} now={now} />
          </p>
        </div>
      )}
    </>
  );
}
