"use client";

/**
 * Opens Social, or its locked page, by the doctor's plan. When the plan cannot
 * be read, Social opens as usual, because the server checks every change.
 */

import { useMyPlanQuery } from "@/hooks/queries/useMyPlanQuery";
import { SocialClient } from "./SocialClient";
import { SocialLocked } from "./SocialLocked";
import { SocialWait } from "./SocialWait";

export function SocialGate({
  token,
  openCardId,
}: {
  token: string;
  openCardId?: string | null;
}): JSX.Element {
  const { data: plan, isPending } = useMyPlanQuery(token);
  if (isPending) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold text-foreground">Social</h1>
        <SocialWait />
      </div>
    );
  }
  if (plan && !plan.socialOpen) return <SocialLocked token={token} plan={plan} />;
  return <SocialClient token={token} openCardId={openCardId} />;
}
