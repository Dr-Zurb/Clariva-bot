"use client";

import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PlanMoveButton } from "@/components/plan/PlanMoveButton";
import { Button } from "@/components/ui/button";
import { useMyPlanQuery, usePlanMove } from "@/hooks/queries/useMyPlanQuery";
import { getMyBilling } from "@/lib/api";
import type { DoctorPlan } from "@/lib/api/plan";
import { formatCurrencyINR, formatDateTime } from "@/lib/format-date";
import { getHaloSenseStatus } from "@/lib/liora/api";
import { HALO_SENSE_NAME } from "@/lib/liora/name";
import { creatorAdds, monthName } from "@/lib/plan/words";
import { queryKeys } from "@/lib/query/keys";
import { SettingsPageShell } from "@/components/settings/SettingsPageShell";
import { useSessionAccessToken } from "@/hooks/useSessionAccessToken";
import type { DoctorBillingSnapshot } from "@/types/billing";

function rupeesFromMinor(minor: number): string {
  return formatCurrencyINR(minor / 100);
}

const PLAN_NAMES: Record<string, string> = {
  clinic: "Clinic plan",
  creator: "Creator plan",
  custom: "Custom plan",
};

/** What the count means on this plan. The count never stops a consult. */
function countNote(data: DoctorBillingSnapshot): string {
  const { planKind, includedConsults } = data.subscription;
  if (planKind === "creator") {
    return `There is no count on Creator. Fair use is about ${includedConsults} a month.`;
  }
  if (data.billableCount > includedConsults) {
    return `You are above the ${includedConsults} in your plan. Nothing stops, and there is no extra charge. After two months in a row above ${includedConsults}, you move to Creator. We tell you first.`;
  }
  return `Your plan has ${includedConsults} a month.`;
}

const FOUNDER_MAIL = (
  <a
    href="mailto:founder@axolem.com?subject=My%20Axolem%20plan"
    className="font-medium text-primary underline-offset-4 hover:underline"
  >
    founder@axolem.com
  </a>
);

/** The free start's AxoAid questions. Not shown to a paying doctor, or while AxoAid is off. */
function FreeQuestions({ token }: { token: string }) {
  const { data } = useQuery({
    queryKey: queryKeys.dashboard.axoAidQuestions(),
    queryFn: async () => (await getHaloSenseStatus(token)).data,
  });
  if (!data?.enabled || data.freeLeft === null) return null;
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
      <h2 className="text-base font-medium text-foreground">{HALO_SENSE_NAME}</h2>
      <p className="mt-3 text-3xl font-semibold text-foreground">
        {data.freeLeft}
        <span className="ml-2 text-sm font-normal text-muted-foreground">
          of {data.freeLimit} free questions left
        </span>
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        You can use up to {data.asksLimit} a day. When they run out, only{" "}
        {HALO_SENSE_NAME} stops. The rest of the app works as before. To keep
        using {HALO_SENSE_NAME}, write to {FOUNDER_MAIL}.
      </p>
    </section>
  );
}

/** The owner's own account, in place of the price and the plan buttons. */
function OwnerAccount() {
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
      <h2 className="text-base font-medium text-foreground">Owner’s account</h2>
      <p className="mt-3 text-sm text-foreground">
        Everything is open, {HALO_SENSE_NAME} has no question limit, and nothing is charged.
      </p>
    </section>
  );
}

/** Up or down, or taking back a move down that has not started. */
function PlanChange({ token, plan }: { token: string; plan: DoctorPlan }) {
  const move = usePlanMove(token);
  if (!plan.canChange) {
    return (
      <p className="text-sm text-muted-foreground">
        Your price was agreed with us. To change your plan, write to{" "}
        {FOUNDER_MAIL}.
      </p>
    );
  }
  if (plan.next) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-foreground">
          You move to Clinic on 1 {monthName(plan.next.from)}. Until then,
          nothing changes.
        </p>
        <Button
          type="button"
          variant="outline"
          disabled={move.isPending}
          onClick={() => move.mutate("creator")}
        >
          {move.isPending ? "Saving…" : "Stay on Creator"}
        </Button>
        {move.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {move.error.message}
          </p>
        ) : null}
      </div>
    );
  }
  if (plan.plan === "creator") {
    return (
      <PlanMoveButton token={token} plan={plan} to="clinic" variant="outline" />
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Creator adds Social: plan your posts, work with your editor, and see which posts bring patients. It is{" "}
        {creatorAdds(plan)} more a month.
      </p>
      <PlanMoveButton token={token} plan={plan} to="creator" />
    </div>
  );
}

/**
 * Settings → Billing. The plan, the teleconsults counted this month, and the
 * invoices. Never shows commission, their consult fee, or patient names.
 */
export default function BillingSettingsPage() {
  const { token, isLoading } = useSessionAccessToken();
  const [data, setData] = useState<DoctorBillingSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { data: plan, isPending: planPending } = useMyPlanQuery(token ?? "");

  const load = useCallback(async () => {
    if (!token) return;
    setError(null);
    try {
      const res = await getMyBilling(token);
      setData(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load billing");
    }
  }, [token]);

  // Reads again when the plan changes, so the price here matches it.
  const planKind = plan?.plan;
  useEffect(() => {
    if (!planPending) void load();
  }, [load, planPending, planKind]);

  if (isLoading || !token || (!data && !error)) {
    return (
      <SettingsPageShell
        title="Billing"
        description="Your Axolem plan, this month’s teleconsults, and your invoices."
        isLoading
      />
    );
  }

  if (error || !data) {
    return (
      <SettingsPageShell
        title="Billing"
        description="Your Axolem plan, this month’s teleconsults, and your invoices."
        loadError={error ?? "Could not load billing"}
        onRetry={() => void load()}
      />
    );
  }

  const { subscription } = data;
  const isMetered = subscription.perConsultMinor > 0;
  const counted = data.consults.filter((row) => row.status === "billable");

  return (
    <SettingsPageShell
      title="Billing"
      description="Your Axolem plan, this month’s teleconsults, and your invoices."
    >
      <div className="mt-6 space-y-6">
        {plan?.owner ? (
          <OwnerAccount />
        ) : (
          <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
            <h2 className="text-base font-medium text-foreground">
              {PLAN_NAMES[subscription.planKind] ?? "Your plan"}
            </h2>
            <p className="mt-3 text-3xl font-semibold text-foreground">
              {rupeesFromMinor(subscription.monthlyMinor)}
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                a month, before GST
              </span>
            </p>
            {subscription.baseWaivedThisPeriod && subscription.baseWaivedUntil ? (
              <p className="mt-3 text-sm font-medium text-foreground">
                Free until the end of {monthName(subscription.baseWaivedUntil)}.
              </p>
            ) : null}
            {subscription.levelsLockedUntil ? (
              <p className="mt-1 text-sm text-muted-foreground">
                Your price stays the same until{" "}
                {monthName(subscription.levelsLockedUntil)}.
              </p>
            ) : null}
            {isMetered ? (
              <p className="mt-3 text-sm text-muted-foreground">
                Covers {subscription.includedConsults} teleconsults a month, then{" "}
                {rupeesFromMinor(subscription.perConsultMinor)} each. This month so
                far: {rupeesFromMinor(data.bill.cappedMinor)}.{" "}
                {data.capReachedCopy ?? ""}
              </p>
            ) : null}
            <p className="mt-4 text-sm text-muted-foreground">
              In-clinic visits are unlimited. We never take a share of what your
              patients pay you. To pay for a year, write to {FOUNDER_MAIL}.
            </p>
            {plan ? (
              <div className="mt-5 border-t border-border pt-5">
                <PlanChange token={token} plan={plan} />
              </div>
            ) : null}
          </section>
        )}

        {plan?.paying === false ? <FreeQuestions token={token} /> : null}

        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h2 className="text-base font-medium text-foreground">
            Teleconsults this month
          </h2>
          <p className="mt-3 text-3xl font-semibold text-foreground">
            {data.billableCount}
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              in {monthName(data.billingPeriod)}
            </span>
          </p>
          {isMetered || plan?.owner ? null : (
            <p className="mt-1 text-sm text-muted-foreground">
              {countNote(data)}
            </p>
          )}
          {counted.length > 0 ? (
            <ul className="mt-4 divide-y divide-border border-t border-border">
              {counted.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm"
                >
                  <span className="font-medium capitalize text-foreground">
                    {row.modality.replace("_", " ")}
                  </span>
                  <span className="text-muted-foreground">
                    {formatDateTime(row.occurredAt)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {data.notBilledCount > 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Not counted: {data.notBilledCount}, such as a second try after a
              call that dropped.
            </p>
          ) : null}
        </section>

        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h2 className="text-base font-medium text-foreground">Invoices</h2>
          {data.invoices.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              {plan?.owner
                ? "No invoices."
                : "No invoices yet. We raise them at month-end and send them separately."}
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {data.invoices.map((inv) => (
                <li
                  key={inv.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm"
                >
                  <span className="font-medium text-foreground">
                    {inv.invoiceNumber}
                  </span>
                  <span className="text-muted-foreground">
                    {monthName(inv.billingPeriod)} ·{" "}
                    {rupeesFromMinor(inv.totalMinor)} · {inv.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </SettingsPageShell>
  );
}
