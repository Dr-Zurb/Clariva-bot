/**
 * Opens AxoAid on this visit, and closes it again: as a pane when `paneOpen`,
 * or as the side sheet. Desktop palette and the phone shell share it.
 */

"use client";

import { Sparkles } from "lucide-react";
import { useOptionalSideSheet } from "@/components/patient-profile/SideSheetHost";
import { isClinicalAiEnabled } from "@/lib/clinical-ai/enabled";
import { requestOpenChartSense, useChartSenseTarget } from "@/lib/cockpit/chart-change-store";
import { cn } from "@/lib/utils";

export function ChartSenseOpenButton({
  className,
  paneOpen = false,
  onClosePane,
}: {
  className?: string;
  /** AxoAid is open as a pane; the button then closes it. */
  paneOpen?: boolean;
  onClosePane?: () => void;
}): JSX.Element | null {
  const sheet = useOptionalSideSheet();
  const chartSense = useChartSenseTarget();
  if (!isClinicalAiEnabled()) return null;
  const allowed = chartSense?.allowed === true;
  const reason = chartSense?.reason || "Clinical AI is off.";
  // An open pane can always be closed, even when AxoAid is not allowed.
  const usable = allowed || paneOpen;

  function toggle(): void {
    if (paneOpen) onClosePane?.();
    else if (sheet?.isOpen("chart-sense")) sheet.close();
    else requestOpenChartSense();
  }

  return (
    <button
      type="button"
      data-testid="cockpit-chart-sense"
      disabled={!usable}
      aria-pressed={paneOpen}
      title={paneOpen ? "Close AxoAid" : allowed ? "AxoAid on this visit" : reason}
      aria-label={usable ? "AxoAid" : reason}
      onClick={toggle}
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1 rounded px-2 text-xs font-medium transition-colors",
        // The same on/off strength as the tab buttons on this row, in violet.
        paneOpen
          ? "bg-ai/15 text-ai hover:bg-ai/25"
          : "bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        "disabled:cursor-not-allowed disabled:text-muted-foreground",
        className,
      )}
    >
      <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden />
      AxoAid
    </button>
  );
}
