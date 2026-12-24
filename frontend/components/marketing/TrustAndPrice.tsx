import Link from "next/link";
import { ArrowRight, Lock, ShieldCheck, Wallet } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatCurrencyINR } from "@/lib/format-date";

import { haloPrimaryButton, SIGNUP_HREF } from "./constants";
import { PlanFeatureList } from "./PlanCard";
import {
  CLINIC_PLAN,
  CREATOR_PLAN,
  STARTS_ON_CLINIC,
  type PlanFeature,
} from "./plans";

const ROWS = [
  {
    icon: ShieldCheck,
    title: "You approve every post.",
    body: "Nothing goes out until you put it on the schedule.",
  },
  {
    icon: Lock,
    title: "Patient records stay out of posts.",
    body: "Your patients' records stay with your practice.",
  },
  {
    icon: Wallet,
    title: "Patients pay into your own account.",
    body: "Axolem is never in the middle and never takes a cut of your fee.",
  },
] as const;

/** The home page speaks to doctors on social media, so it leads with Creator. */
const HIGHLIGHTS: readonly PlanFeature[] = [
  { text: "Your content board, and a login for your editor" },
  { text: "Bookings counted on the post they came from" },
  { text: "In-clinic visits and teleconsults, never charged per patient" },
  { text: "Charts, prescriptions, and free front desk logins" },
];

const linkClass =
  "font-medium text-[hsl(var(--halo-blue))] underline-offset-4 hover:underline";

/** Home-only trust rows and the price card. /clinics keeps TrustBand. */
export function TrustAndPrice() {
  return (
    <section className="bg-[hsl(var(--halo-mist))] py-20 sm:py-24">
      <div className="mx-auto grid max-w-6xl items-start gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[hsl(var(--halo-blue))]">
            Trust
          </p>
          <ul className="mt-6 space-y-6">
            {ROWS.map((row) => {
              const Icon = row.icon;
              return (
                <li key={row.title} className="flex gap-4">
                  <span
                    aria-hidden
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[hsl(var(--halo-blue))]/10 text-[hsl(var(--halo-blue))]"
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-lg font-semibold text-[hsl(var(--halo-navy))]">
                      {row.title}
                    </span>
                    <span className="mt-1 block text-base text-[hsl(var(--halo-ink))]/70">
                      {row.body}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-8 text-sm text-[hsl(var(--halo-ink))]/70">
            Read how we handle data in our{" "}
            <Link href="/privacy" className={linkClass}>
              Privacy Policy
            </Link>
            ,{" "}
            <Link href="/terms" className={linkClass}>
              Terms
            </Link>
            , and{" "}
            <Link href="/data-deletion" className={linkClass}>
              Data Deletion
            </Link>{" "}
            policy.
          </p>
        </div>

        <div className="rounded-3xl border border-[hsl(var(--halo-navy))]/10 bg-white p-8 shadow-[0_30px_70px_-28px_hsl(var(--halo-navy)_/_0.45)]">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[hsl(var(--halo-blue))]">
            Creator plan
          </p>
          <p className="mt-4 flex items-end gap-2">
            <span className="text-5xl font-bold tracking-tight text-[hsl(var(--halo-navy))]">
              {formatCurrencyINR(CREATOR_PLAN.monthly)}
            </span>
            <span className="mb-1 text-base text-[hsl(var(--halo-ink))]/70">
              / month
            </span>
          </p>
          <p className="mt-3 text-base text-[hsl(var(--halo-ink))]/70">
            One flat price for the posts and the practice.
          </p>
          <div className="mt-6">
            <PlanFeatureList features={HIGHLIGHTS} />
          </div>
          <p className="mt-5 border-t border-black/5 pt-5 text-sm text-[hsl(var(--halo-ink))]/70">
            Not on social media? The Clinic plan is{" "}
            {formatCurrencyINR(CLINIC_PLAN.monthly)} a month. Prices exclude
            GST. {STARTS_ON_CLINIC}
          </p>
          <Button
            asChild
            size="lg"
            className={`mt-6 w-full ${haloPrimaryButton}`}
          >
            <Link href={SIGNUP_HREF}>
              Get started
              <ArrowRight />
            </Link>
          </Button>
          <p className="mt-3 text-center">
            <Link href="/pricing" className={linkClass}>
              Compare both plans
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
