"use client";

/** Kept apart from SocialGate, so this small phone page does not load the board. */

import Link from "next/link";
import { useMyPlanQuery } from "@/hooks/queries/useMyPlanQuery";
import { IdeaCapture } from "./IdeaCapture";
import { SocialWait } from "./SocialWait";

/** New idea, or the way to Social when it is locked. */
export function IdeaGate(props: React.ComponentProps<typeof IdeaCapture>): JSX.Element {
  const { data: plan, isPending } = useMyPlanQuery(props.token);
  if (isPending) return <SocialWait />;
  if (plan && !plan.socialOpen) {
    return (
      <div className="mx-auto w-full max-w-md space-y-3">
        <h1 className="text-xl font-semibold text-foreground">New idea</h1>
        <p className="text-sm text-muted-foreground">
          Social is locked on your plan, so a new idea can’t be saved.
        </p>
        <Link
          href="/dashboard/social"
          className="inline-block text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Open Social
        </Link>
      </div>
    );
  }
  return <IdeaCapture {...props} />;
}
