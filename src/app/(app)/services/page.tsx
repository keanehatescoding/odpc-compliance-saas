import type { Metadata } from "next";
import Link from "next/link";
import { Clock, FileCheck } from "lucide-react";
import { buttonClass, Card, FormMessage, PageHeader, Pill } from "@/components/ui";
import { db } from "@/db";
import { formatPaymentAmount, formatReceiptNumber, sellerFromEnv } from "@/lib/billing";
import { formatDate, todayInKenya } from "@/lib/dates";
import { formatKsh, ORG_SIZES, type OrgSize } from "@/lib/dpa";
import { paystackFromEnv } from "@/lib/paystack";
import { serviceOrdersFor } from "@/lib/service-orders";
import { SERVICE_KEYS, SERVICE_ORDER_STATUSES, SERVICES, type ServiceKey, type ServiceOrderStatus } from "@/lib/services";
import { requireOrgContext } from "@/lib/session";
import { OrderForm } from "./order-form";

export const metadata: Metadata = { title: "Expert services" };

// Set by the return from Paystack checkout (see ../billing/callback/route.ts).
const PAYMENT_NOTICES = {
  paid: { message: "Payment received, thank you. We'll be in touch to get started.", tone: "success" },
  unpaid: { message: "The payment didn't go through, so you haven't been charged. You can try again below.", tone: "error" },
  checking: {
    message:
      "We're waiting for Paystack to confirm your payment. If you approved it, refresh this page in a minute, and don't pay again meanwhile.",
    tone: "success",
  },
  problem: { message: "Something went wrong confirming your payment. Contact us and we'll sort it out.", tone: "error" },
} as const;

const STATUS_TONE: Record<ServiceOrderStatus, "stone" | "amber" | "red"> = {
  awaiting_payment: "stone",
  paid: "amber",
  in_progress: "amber",
  delivered: "stone",
  cancelled: "red",
};

export default async function ServicesPage({ searchParams }: PageProps<"/services">) {
  const { org, role } = await requireOrgContext();
  const { payment, service } = await searchParams;
  const size = org.size as OrgSize;
  const orders = await serviceOrdersFor(db, org.id);
  const canOrder = role !== "member";
  const contact = sellerFromEnv().email;
  const paymentsReady = paystackFromEnv() !== null;
  const notice = typeof payment === "string" && payment in PAYMENT_NOTICES ? PAYMENT_NOTICES[payment as keyof typeof PAYMENT_NOTICES] : null;
  const options = Object.fromEntries(
    SERVICE_KEYS.map((k) => [k, `${SERVICES[k].name}: ${formatKsh(SERVICES[k].prices[size])}`]),
  );
  const preselected = typeof service === "string" && service in SERVICES ? service : undefined;

  return (
    <>
      <PageHeader
        title="Expert services"
        description="One-off help from a data protection specialist, paid once and separate from your subscription."
      />
      <div className="space-y-6">
        {notice && <FormMessage message={notice.message} tone={notice.tone} />}

        <div className="grid gap-4 md:grid-cols-2">
          {SERVICE_KEYS.map((key) => {
            const s = SERVICES[key];
            return (
              <Card key={key} className="flex flex-col">
                <h2 className="font-semibold">{s.name}</h2>
                <p className="mt-1 text-2xl font-semibold">{formatKsh(s.prices[size])}</p>
                <p className="text-xs text-stone-600">One-off price for a {ORG_SIZES[size].toLowerCase()}</p>
                <p className="mt-3 text-sm text-stone-700">{s.description}</p>
                <dl className="mt-4 mb-5 space-y-3 border-t border-stone-100 pt-4 text-sm text-stone-700">
                  <div className="flex gap-3">
                    <FileCheck size={18} className="mt-0.5 shrink-0 text-brand-700" aria-hidden />
                    <div><dt className="font-medium text-stone-900">What you get</dt><dd>{s.deliverable}</dd></div>
                  </div>
                  <div className="flex gap-3">
                    <Clock size={18} className="mt-0.5 shrink-0 text-brand-700" aria-hidden />
                    <div><dt className="font-medium text-stone-900">How long it takes</dt><dd>{s.turnaround}, once we&apos;ve agreed the details</dd></div>
                  </div>
                </dl>
                {canOrder && paymentsReady && (
                  <Link href={`/services?service=${key}#order`} className={`${buttonClass.primary} mt-auto min-h-11`}>
                    Order {s.noun}
                  </Link>
                )}
                {canOrder && !paymentsReady && contact && (
                  <a href={`mailto:${contact}?subject=${encodeURIComponent(s.name)}`} className={`${buttonClass.secondary} mt-auto min-h-11`}>
                    Ask for an invoice
                  </a>
                )}
              </Card>
            );
          })}
        </div>

        <Card id="order" className="scroll-mt-6">
          <h2 className="font-semibold">Order a service</h2>
          {canOrder ? (
            paymentsReady ? (
              <div className="mt-4 max-w-xl">
                <OrderForm key={preselected} options={options} initial={preselected} />
                <p className="mt-3 text-xs text-stone-500">
                  Pay by M-Pesa or card through Paystack. The turnaround starts once we&apos;ve agreed the details with you.
                </p>
              </div>
            ) : (
              <p className="mt-2 text-sm text-stone-700">{contact ? <>Online payment isn&apos;t available yet. Email <a href={`mailto:${contact}`} className="font-medium text-brand-700 hover:underline">{contact}</a> to order by invoice.</> : "Online ordering isn't available yet."}</p>
            )
          ) : (
            <p className="mt-2 text-sm text-stone-700">Ask an owner or admin to order a service.</p>
          )}
        </Card>

        {orders.length > 0 && (
          <section aria-labelledby="orders">
            <h2 id="orders" className="mb-4 text-lg font-bold tracking-tight">Your orders</h2>
            <ul className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">
              {orders.map(({ order, payment: p }) => {
                const status = order.status as ServiceOrderStatus;
                return (
                  <li key={order.id} className="flex flex-col gap-3 p-4 text-sm sm:flex-row sm:justify-between sm:gap-6 sm:p-5">
                    <div className="min-w-0 wrap-anywhere">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">
                        {SERVICES[p.service as ServiceKey].name}
                        <Pill tone={STATUS_TONE[status]}>{SERVICE_ORDER_STATUSES[status]}</Pill>
                      </p>
                      {order.notes && <p className="mt-1 max-w-2xl whitespace-pre-line text-stone-600">{order.notes}</p>}
                      <p className="mt-1 text-xs text-stone-600">
                        {p.paidAt && <>Ordered {formatDate(todayInKenya(p.paidAt))}</>}
                        {order.deliveredAt && <> · Delivered {formatDate(todayInKenya(order.deliveredAt))}</>}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end sm:justify-start sm:gap-1">
                      <span className="font-medium">{formatPaymentAmount(p)}</span>
                      {p.receiptNumber !== null && (
                        <Link href={`/billing/receipts/${p.id}`} className="inline-flex min-h-11 items-center font-medium text-brand-700 hover:underline sm:min-h-0">
                          Receipt {formatReceiptNumber(p.receiptNumber)}
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
