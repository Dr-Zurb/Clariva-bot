import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { FinalCtaBand } from "@/components/marketing/FinalCtaBand";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { PlanCard } from "@/components/marketing/PlanCard";
import { DEMO_HREF } from "@/components/marketing/constants";
import {
  CLINIC_PLAN,
  CLINIC_TELECONSULTS,
  CREATOR_FAIR_USE,
  CREATOR_PLAN,
  STARTS_ON_CLINIC,
  WHATSAPP_MONTHLY_MESSAGES,
  WHATSAPP_PACK_MESSAGES,
  WHATSAPP_PACK_PRICE,
} from "@/components/marketing/plans";
import { formatCurrencyINR, formatNumber } from "@/lib/format-date";

const TITLE = `Axolem pricing: Clinic ${formatCurrencyINR(CLINIC_PLAN.monthly)}, Creator ${formatCurrencyINR(CREATOR_PLAN.monthly)} a month`;
const DESCRIPTION =
  "Two plans, one flat price each. In-clinic visits are unlimited, front desk logins are free, and we never charge per patient.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
    siteName: "Axolem",
    images: [{ url: "/brand/axolem/logo-light-1200w.png", width: 1200, height: 465 }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/brand/axolem/logo-light-1200w.png"],
  },
};

const GOOD_TO_KNOW = [
  {
    question: `What if I do more than ${CLINIC_TELECONSULTS} teleconsults on Clinic?`,
    answer: `Nothing stops, and there is no extra charge. If you go above ${CLINIC_TELECONSULTS} two months in a row, you move to Creator from the next month. We tell you first.`,
  },
  {
    question: "What does fair use mean on Creator?",
    answer: `About ${CREATOR_FAIR_USE} teleconsults a month. If you stay above that for two months, we call you and agree a price. Nothing shuts off.`,
  },
  {
    question: "What if I need more WhatsApp messages?",
    answer: `${formatNumber(WHATSAPP_MONTHLY_MESSAGES)} a month is enough for about 30 patients a day. After that, ${formatNumber(WHATSAPP_PACK_MESSAGES)} extra messages cost ${formatCurrencyINR(WHATSAPP_PACK_PRICE)}, and they don't expire. WhatsApp is coming soon.`,
  },
  {
    question: "Do you take a share of my fee?",
    answer:
      "No. Patients pay into your own account, and we never take a cut.",
  },
  {
    question: "What if my clinic has more than one doctor?",
    answer:
      "The price is for each doctor. Front desk logins are free.",
  },
  {
    question: "Am I locked in?",
    answer: "No. The monthly plan has no lock-in.",
  },
] as const;

export default function PricingPage() {
  return (
    <div className="halo flex min-h-screen flex-col bg-white text-[hsl(var(--halo-ink))]">
      <MarketingNav />
      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-[hsl(var(--halo-mist))] to-white"
          />
          <div className="mx-auto max-w-5xl px-4 pb-10 pt-14 text-center sm:px-6 sm:pt-20">
            <h1 className="mx-auto max-w-3xl text-4xl font-bold leading-[1.1] tracking-tight text-[hsl(var(--halo-navy))] sm:text-5xl">
              One flat price. Never per patient.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-[hsl(var(--halo-ink))]/70">
              Pick the plan that fits how you practise. See as many patients in
              your clinic as you like, and the price stays the same.
            </p>
          </div>
          <div className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
            <div className="grid gap-6 md:grid-cols-2">
              <PlanCard plan={CLINIC_PLAN} />
              <PlanCard plan={CREATOR_PLAN} highlight />
            </div>
            <p className="mt-6 text-center text-sm text-[hsl(var(--halo-ink))]/70">
              Prices are for one doctor and exclude GST. {STARTS_ON_CLINIC}
            </p>
          </div>
        </section>

        <section className="bg-[hsl(var(--halo-mist))] py-14">
          <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 sm:px-6 md:flex-row md:items-center md:justify-between md:gap-12">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight text-[hsl(var(--halo-navy))]">
                The first ten doctors get three months free.
              </h2>
              <p className="mt-3 leading-relaxed text-[hsl(var(--halo-ink))]/75">
                After that, your price stays the same until the end of your
                first year. In return, we ask for a case study and two
                introductions to doctors you know.
              </p>
            </div>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="shrink-0 border-[hsl(var(--halo-blue))]/30 bg-white text-[hsl(var(--halo-navy))] hover:bg-white/70 hover:text-[hsl(var(--halo-navy))]"
            >
              <Link href={DEMO_HREF}>Book a demo</Link>
            </Button>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 pt-16 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight text-[hsl(var(--halo-navy))] sm:text-3xl">
            Good to know
          </h2>
          <dl className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2">
            {GOOD_TO_KNOW.map((item) => (
              <div key={item.question}>
                <dt className="font-semibold text-[hsl(var(--halo-navy))]">
                  {item.question}
                </dt>
                <dd className="mt-2 text-sm leading-relaxed text-[hsl(var(--halo-ink))]/75">
                  {item.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <FinalCtaBand />
      </main>
      <MarketingFooter />
    </div>
  );
}
