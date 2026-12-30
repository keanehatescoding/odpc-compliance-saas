"use client";

import { useEffect, useState } from "react";

function format(ms: number): string {
  const abs = Math.abs(ms);
  const h = Math.floor(abs / 3_600_000);
  const m = Math.floor((abs % 3_600_000) / 60_000);
  const text = h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
  return ms >= 0 ? `${text} left` : `${text} overdue`;
}

/** Time left until `deadline`, ticking faster as the deadline nears. */
export function Countdown({ deadline, now }: { deadline: string; now: string }) {
  const end = Date.parse(deadline);
  const [current, setCurrent] = useState(() => Date.parse(now));
  useEffect(() => {
    const tick = () => setCurrent(Date.now());
    const interval = () => {
      const left = end - Date.now();
      if (left < 3_600_000) return 1_000;
      if (left < 14_400_000) return 10_000;
      return 30_000;
    };
    let t = setInterval(tick, interval());
    const adjust = setInterval(() => {
      clearInterval(t);
      t = setInterval(tick, interval());
    }, 60_000);
    return () => {
      clearInterval(t);
      clearInterval(adjust);
    };
  }, [end]);
  return <span className="tabular-nums">{format(end - current)}</span>;
}
