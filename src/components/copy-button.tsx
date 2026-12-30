"use client";

import { useCallback, useState } from "react";
import { buttonClass } from "@/components/ui";

export function CopyButton({ text, label = "Copy to clipboard" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const copy = useCallback(async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [text]);

  return (
    <button type="button" onClick={copy} className={buttonClass.secondary}>
      {copied ? "Copied!" : label}
    </button>
  );
}
