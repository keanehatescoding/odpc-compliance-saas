import { ArrowDown, ArrowRight, Plus } from "lucide-react";
import { HomeNav, ProductTour } from "./home-tour";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LegalLinks } from "@/components/legal-links";
import { Logo } from "@/components/logo";
import { ORG_SIZES, ORG_SIZE_KEYS, formatKsh } from "@/lib/dpa";
import { PLAN_PRICES, TRIAL_DAYS } from "@/lib/plans";
import { getCurrentUser } from "@/lib/session";

const steps = [
  ["Add your registration", "Enter your ODPC certificate dates. Still waiting for a certificate? Start with the date you applied."],
  ["Record how you use data", "Pick a template for your sector, from school admissions to patient records. Edit it to match what your team actually does."],
  ["Get reminders by email", "Kinga sends your first reminder 90 days before your certificate expires and follows up as the deadline approaches."],
];

const questions = [
  ["Who can access our records?", "Your team signs in with individual accounts. Owners and admins manage invitations. Kinga staff can see account details and record counts in the staff dashboard, but not the contents of your records."],
  ["Can Kinga register my business with the ODPC?", "You apply and renew directly with the Office of the Data Protection Commissioner (ODPC). Kinga keeps track of your application, certificate dates and reminders."],
  ["Can I start without a certificate?", "Yes. Skip registration during setup and start with your processing records. You can add a certificate later from your dashboard."],
  ["Can my colleagues help?", "Yes. Owners and admins can invite colleagues by email. Each person signs in with their own account to work on the same organisation’s records."],
  ["Can I take my records with me?", "You can export your record of processing activities as a CSV and print your compliance report. Owners and admins can also download the organisation’s data from Settings."],
];

function Start() {
  return (
    <Link href="/signup" className="inline-flex items-center gap-4 rounded-full bg-[#006744] px-6 py-4 text-base font-bold text-white transition-colors hover:bg-brand-900">
      Start your free trial
      <ArrowRight size={19} aria-hidden />
    </Link>
  );
}

const wrap = "mx-auto max-w-6xl px-5 sm:px-10";
const heading = "text-3xl font-bold tracking-[-0.045em] sm:text-5xl";
const section = "scroll-mt-6 border-b border-[#123c2c]/15 py-16 sm:py-24";

export default async function Home({ searchParams }: PageProps<"/">) {
  if (await getCurrentUser()) redirect("/dashboard");
  const { account } = await searchParams;
  return (
    <div className="bg-[#fcfaf3] text-[#073626]">
      <header className={wrap + " relative flex items-center justify-between gap-2 py-5 sm:py-7"}>
        <Logo />
        <HomeNav />
        <div className="ml-auto flex items-center gap-3 text-xs md:ml-0 font-semibold lg:gap-5 lg:text-sm">
          <Link className="hover:underline" href="/login">Sign in</Link>
          <Link className="rounded-full border border-brand-900 px-3 max-[360px]:hidden py-2.5 hover:bg-brand-900 hover:text-white lg:px-5" href="/signup">Get started</Link>
        </div>
      </header>
      <main>
        {account === "deleted" && <p role="status" className="bg-brand-100 p-3 text-center">Your account has been deleted.</p>}
        <section className={wrap + " grid items-center gap-12 py-14 text-center sm:py-20 lg:grid-cols-[1.25fr_1fr] lg:py-16 lg:text-left"}>
          <div>
            <h1 className="text-[clamp(1.85rem,9.1vw,5rem)] lg:text-[clamp(3.25rem,5.35vw,3.9rem)] leading-[1.04] font-bold tracking-[-0.05em] [word-spacing:0.055em]">
              Stay ahead of<br /><span className="text-[#08764c]">ODPC renewals.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-[34rem] text-balance text-base leading-relaxed font-medium text-[#42594e] sm:text-[1.18rem] lg:mx-0 lg:max-w-md">
              Kinga reminds Kenyan businesses when to renew, keeps data protection records together and helps teams respond to breaches.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 lg:justify-start">
              <Start />
              <a href="#preview" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold hover:underline">See how it works <ArrowDown size={16} aria-hidden /></a>
            </div>
            <p className="mt-3 text-xs font-medium text-[#506157]">{TRIAL_DAYS} days free · No card required</p>
          </div>
          <Image
            src="/completed-task.svg"
            alt=""
            width={960}
            height={888}
            unoptimized
            preload
            className="mx-auto h-auto w-4/5 max-w-sm lg:w-full lg:max-w-md"
          />
        </section>
        <div className={wrap}>
          <ProductTour />
          <section id="how" className={section}>
            <h2 className={heading}>How Kinga works</h2>
            <ol className="mt-10 grid gap-9 md:grid-cols-3">
              {steps.map(([title, detail], i) => (
                <li key={title} className="border-t border-[#123c2c]/20 pt-5">
                  <span className="text-sm font-bold text-brand-700">0{i + 1}</span>
                  <h3 className="mt-4 text-xl font-bold tracking-tight">{title}</h3>
                  <p className="mt-3 leading-7 text-[#485b51]">{detail}</p>
                </li>
              ))}
            </ol>
          </section>
          <section id="pricing" className={section + " grid gap-9 lg:grid-cols-[2fr_3fr]"}>
            <div><h2 className={heading}>Pricing</h2>
              <p className="mt-5 max-w-sm leading-7">Try Kinga free for {TRIAL_DAYS} days. Choose a plan based on the size of your organisation. Pay annually to save two months.</p>
              <p className="mt-4 max-w-sm text-sm leading-6 text-stone-600">Your organisation size in Settings determines your subscription price. ODPC registration and renewal fees are separate.</p>
            </div>
            <table className="w-full text-left text-[13px] tabular-nums sm:text-base">
              <thead><tr className="text-brand-700"><th className="pb-4">Business size</th><th className="pb-4 text-right">Monthly</th><th className="pb-4 text-right">Annual</th></tr></thead>
              <tbody>{ORG_SIZE_KEYS.map(size => (
                <tr key={size} className="border-t border-[#123c2c]/15">
                  <th scope="row" className="py-5 pr-2 font-semibold">{ORG_SIZES[size]}</th>
                  <td className="pl-2 text-right whitespace-nowrap">{formatKsh(PLAN_PRICES[size].month)}</td>
                  <td className="pl-2 text-right whitespace-nowrap">{formatKsh(PLAN_PRICES[size].year)}</td>
                </tr>
              ))}</tbody>
            </table>
          </section>
          <section id="faq" className={section + " grid gap-9 lg:grid-cols-[2fr_3fr]"}>
            <h2 className={heading}>Common questions</h2>
            <div>{questions.map(([title, answer]) => (
              <details key={title} className="group border-b border-[#123c2c]/15 last:border-0">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-bold">
                  {title}<Plus aria-hidden className="shrink-0 group-open:rotate-45" size={20} />
                </summary>
                <p className="pb-6 leading-7 text-[#485b51]">{answer}</p>
              </details>
            ))}</div>
          </section>
          <section className="py-16 text-center sm:py-24">
            <h2 className={heading + " mb-8"}>Get your records in order.</h2>
            <Start />
          </section>
        </div>
      </main>
      <footer className={wrap + " flex flex-wrap items-center justify-between gap-5 border-t border-[#123c2c]/15 py-8 text-xs text-stone-600"}>
        <Logo />
        <nav aria-label="Product" className="flex flex-wrap gap-4 font-semibold">
          <a href="#preview">Product tour</a><a href="#pricing">Pricing</a><a href="#faq">Help</a><Link href="/login">Sign in</Link>
        </nav>
        <LegalLinks />
        <span className="w-full">Kinga helps you organise compliance work. It is not legal advice.</span>
      </footer>
    </div>
  );
}
