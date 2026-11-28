/**
 * Opens Halo Sense on this visit. Desktop palette and the phone shell share it.
 */

"use client";

import { Sparkles } from "lucide-react";
import { isClinicalAiEnabled } from "@/lib/clinical-ai/enabled";
import { requestOpenChartSense, useChartSenseTarget } from "@/lib/cockpit/chart-change-store";
import { cn } from "@/lib/utils";

export function ChartSenseOpenButton({ className }: { className?: string }): JSX.Element | null {
  const chartSense = useChartSenseTarget();
  if (!isClinicalAiEnabled()) return null;
  const allowed = chartSense?.allowed === true;
  const reason = chartSense?.reason || "Clinical AI is off.";
  return (
    <button
      type="button"
      data-testid="cockpit-chart-sense"
      disabled={!allowed}
      title={allowed ? "Halo Sense on this visit" : reason}
      aria-label={allowed ? "Halo Sense" : reason}
      onClick={() => requestOpenChartSense()}
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1 rounded border border-primary/40 bg-primary/10 px-2 text-xs font-medium text-foreground",
        "hover:bg-muted",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        "disabled:cursor-not-allowed disabled:text-muted-foreground",
        className,
      )}
    >
      <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden />
      Halo Sense
    </button>
  );
}
