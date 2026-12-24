import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatCurrencyINR } from "@/lib/format-date";
import { cn } from "@/lib/utils";

import { haloPrimaryButton, SIGNUP_HREF } from "./constants";
import { yearlySaving, type Plan, type PlanFeature } from "./plans";

/** Ticks for what a plan includes. A coming-soon line says so, with no tick. */
export function PlanFeatureList({
  features,
}: {
  features: readonly PlanFeature[];
}) {
  return (
    <ul className="space-y-3">
      {features.map((feature) => (
        <li
          key={feature.text}
          className="flex items-start gap-3 text-sm leading-6 text-[hsl(var(--halo-ink))]/80"
        >
          {feature.comingSoon ? (
            <span
              aria-hidden
              className="mx-[0.3125rem] mt-[0.7rem] h-1.5 w-1.5 shrink-0 rounded-full bg-[hsl(var(--halo-ink))]/30"
            />
          ) : (
            <Check
              aria-hidden
              className="mt-1 h-4 w-4 shrink-0 text-[hsl(var(--halo-blue))]"
            />
          )}
          <span>
            {feature.text}{" "}
            {feature.comingSoon ? (
              <span className="inline-block whitespace-nowrap rounded-full bg-[hsl(var(--halo-mist))] px-2 text-xs font-medium leading-5 text-[hsl(var(--halo-blue))]">
                Coming soon
              </span>
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

type PlanCardProps = {
  plan: Plan;
  /** Blue border and a filled button. Use it on one card at a time. */
  highlight?: boolean;
  className?: string;
};

export function PlanCard({ plan, highlight = false, className }: PlanCardProps) {
  return (
    <div
      className={cn(
        "flex flex-col rounded-3xl border bg-white p-6 sm:p-8",
        highlight
          ? "border-[hsl(var(--halo-blue))] shadow-[0_30px_70px_-28px_hsl(var(--halo-navy)_/_0.45)]"
          : "border-[hsl(var(--halo-navy))]/10 shadow-sm",
        className
      )}
    >
      <h2 className="text-xl font-semibold text-[hsl(var(--halo-navy))]">
        {plan.name}
      </h2>
      <p className="mt-1 text-sm text-[hsl(var(--halo-ink))]/70">
        {plan.audience}
      </p>
      <p className="mt-6 flex items-end gap-2">
        <span className="text-5xl font-bold tracking-tight text-[hsl(var(--halo-navy))]">
          {formatCurrencyINR(plan.monthly)}
        </span>
        <span className="mb-1 text-base text-[hsl(var(--halo-ink))]/70">
          a month
        </span>
      </p>
      <p className="mt-2 text-sm text-[hsl(var(--halo-ink))]/70">
        Or {formatCurrencyINR(plan.yearly)} a year. You save{" "}
        {formatCurrencyINR(yearlySaving(plan))}.
      </p>
      <div className="mt-6 border-t border-black/5 pt-6">
        <p className="mb-4 text-sm font-semibold text-[hsl(var(--halo-navy))]">
          {plan.featuresTitle}
        </p>
        <PlanFeatureList features={plan.features} />
      </div>
      <div className="mt-auto pt-8">
        <Button
          asChild
          size="lg"
          variant={highlight ? "default" : "outline"}
          className={cn(
            "w-full",
            highlight
              ? haloPrimaryButton
              : "border-[hsl(var(--halo-blue))]/30 text-[hsl(var(--halo-navy))] hover:bg-[hsl(var(--halo-mist))] hover:text-[hsl(var(--halo-navy))]"
          )}
        >
          <Link href={SIGNUP_HREF}>
            Get started
            <ArrowRight />
          </Link>
        </Button>
      </div>
    </div>
  );
}
