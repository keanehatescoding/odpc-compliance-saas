"use client";

import { useRef, useState } from "react";
import { BadgeCheck, ChevronDown, FileStack, Menu, ShieldAlert, X } from "lucide-react";

const links = [["preview", "Product tour"], ["how", "How it works"], ["pricing", "Pricing"], ["faq", "FAQs"]];

export function HomeNav() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <nav aria-label="Main" className="order-last md:order-none" onKeyDown={e => { if (e.key === "Escape" && open) { setOpen(false); toggle.current?.focus(); } }}>
      <button ref={toggle} aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"} aria-controls="home-links"
        className="grid size-11 place-items-center md:hidden" onClick={() => setOpen(!open)}>
        {open ? <X /> : <Menu />}
      </button>
      <div id="home-links" className={(open ? "flex" : "hidden") + " absolute inset-x-4 top-full z-20 flex-col rounded-xl border border-brand-100 bg-white p-3 text-sm font-semibold shadow-lg md:static md:flex md:flex-row md:gap-5 md:border-0 md:bg-transparent md:p-0 md:shadow-none lg:gap-8"}>
        {links.map(([id, text]) => <a key={id} href={"#" + id} className="px-3 py-3 hover:underline md:px-0" onClick={() => setOpen(false)}>{text}</a>)}
      </div>
    </nav>
  );
}

const examples = [
  ["School", "Sunrise Academy", "Student admissions", "Review who can access pupil and guardian details.", "A class list was sent to the wrong parent."],
  ["Clinic", "Acacia Clinic", "Patient records", "Check how long the clinic keeps consultation notes.", "A lab result was emailed to the wrong patient."],
  ["SACCO", "Umoja SACCO", "Member verification", "Review how staff store members’ identity documents.", "A member statement was attached to the wrong email."],
  ["Retail", "Maua Stores", "Customer deliveries", "Check which delivery partners receive customer addresses.", "A delivery list was shared outside the team."],
];

export function ProductTour() {
  const [index, select] = useState(0);
  const [, name, activity, review, incident] = examples[index];
  const rows = [
    { icon: BadgeCheck, label: "ODPC registration", title: "Renewal in 30 days", body: "Your team receives an email reminder. Renew through the ODPC, then update the certificate dates in Kinga." },
    { icon: FileStack, label: "Processing records", title: activity, body: review },
    { icon: ShieldAlert, label: "Data breaches", title: "Review an incident", body: incident + " Log when you found out, assess the impact and track any notification deadlines." },
  ];
  return (
    <section id="preview" className="grid scroll-mt-4 items-center gap-8 rounded-3xl bg-[#e5f1e9] p-5 sm:p-10 lg:grid-cols-[2fr_3fr] lg:gap-14 lg:p-14">
      <div>
        <h2 className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl">See Kinga at work</h2>
        <p className="mt-4 leading-7 text-[#42594e]">Choose a business and open a task to see how your team could use Kinga.</p>
        <div role="group" aria-label="Example business" className="mt-6 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:grid">
          {examples.map(([sector], i) => (
            <button key={sector} aria-pressed={index === i} onClick={() => select(i)}
              className="min-h-11 cursor-pointer rounded-full border border-brand-700/40 px-4 text-sm font-semibold hover:border-brand-700 aria-pressed:bg-brand-900 aria-pressed:text-white">{sector}</button>
          ))}
        </div>
      </div>
      <div className="rounded-2xl border border-brand-900/10 bg-white px-4 py-5 shadow-sm sm:px-7" aria-live="polite">
        <p className="text-xs font-semibold text-brand-700">Sample dashboard</p>
        <h3 className="mt-1 mb-4 text-xl font-bold">{name}</h3>
        {rows.map(({ icon: Icon, label, title, body }, i) => (
          <details key={name + label} open={i === 0} className="group border-t border-stone-200">
            <summary className="flex cursor-pointer list-none items-center gap-3 py-4">
              <Icon aria-hidden size={20} className="shrink-0 text-brand-700" />
              <span><span className="block text-xs text-stone-600">{label}</span><strong className="text-sm">{title}</strong></span>
              <ChevronDown aria-hidden size={18} className="ml-auto shrink-0 group-open:rotate-180" />
            </summary>
            <p className="pb-4 pl-8 text-sm leading-6 text-stone-600">{body}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
