"use client";

import Link from "next/link";
import { useState } from "react";
import type { ComponentProps } from "react";
import { TextField } from "@/components/ui";

export function PasswordField({ current = false, ...props }: Omit<ComponentProps<typeof TextField>, "autoComplete" | "type"> & { current?: boolean }) {
  const [visible, setVisible] = useState(false);
  const action = visible ? "Hide" : "Show";
  return (
    <div className="relative [&_input]:pr-12">
      {current && (
        <Link className="absolute top-0 right-0 text-sm font-semibold text-brand-700 hover:underline" href="/forgot-password">
          Forgot password?
        </Link>
      )}
      <TextField {...props} type={visible ? "text" : "password"} autoComplete={current ? "current-password" : "new-password"} />
      <button
        type="button"
        className="absolute top-[26px] right-0 grid size-12 place-items-center rounded-lg text-stone-500 hover:text-brand-700"
        aria-label={action + " " + props.label.toLowerCase()}
        aria-controls={props.name}
        onClick={() => setVisible(!visible)}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          {visible && <path d="M3 3l18 18" />}
        </svg>
      </button>
    </div>
  );
}
