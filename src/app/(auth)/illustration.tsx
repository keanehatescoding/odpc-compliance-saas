"use client";

import Image from "next/image";
import { useSelectedLayoutSegment } from "next/navigation";

export function AuthIllustration() {
  const segment = useSelectedLayoutSegment();
  const team = segment === "signup" || segment === "invite" || segment === "no-organisation";

  return (
    <aside className="sticky top-0 hidden h-dvh py-5 pr-5 lg:block">
      <div className="flex h-full flex-col items-center justify-center gap-12 rounded-3xl bg-[#e8f3ec] px-10 text-center">
        <Image
          src={team ? "/team-goals.svg" : "/secure-login.svg"}
          width={team ? 951 : 793}
          height={team ? 428 : 552}
          unoptimized
          alt=""
          className="h-auto max-h-[44vh] w-full max-w-md object-contain"
        />
        <div className="max-w-sm">
          <p className="text-2xl font-bold tracking-tight">{team ? "Bring your team together" : "Stay ahead of renewals"}</p>
          <p className="mt-3 leading-7 text-[#42594e]">
            {team
              ? "Invite colleagues to keep your organisation’s data protection records up to date."
              : "Kinga sends email reminders starting 90 days before your ODPC certificate expires."}
          </p>
        </div>
      </div>
    </aside>
  );
}
