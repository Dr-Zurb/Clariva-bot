"use client";

/**
 * ObjectivePane — pane wrapper that mounts the cv2-06 ObjectiveSection in its own
 * pane within the Telemed-Video tree. Created by csf-03 (2026-05-19) for Phase 2 foothold.
 * chp-03 added the R-HISTORY-landed telemetry event (2026-05-21).
 *
 * Reads RxFormContext from the lifted provider in PatientProfilePage (csf-01).
 */
import { useEffect, useState } from "react";
import PaneHeader from "@/components/patient-profile/PaneHeader";
import { ObjectiveSection } from "@/components/cockpit/rx/sections/ObjectiveSection";
import { SoapSectionListSkeleton } from "@/components/cockpit/rx/sections/section-chrome";
import { useRxForm } from "@/components/cockpit/rx/RxFormContext";
import { useRxSectionLock } from "@/components/cockpit/rx/useRxLock";
import { trackCockpitV2RHistoryLanded } from "@/lib/patient-profile/telemetry";
import { parseExam } from "@/lib/cockpit/exam-findings";
import { useTabSetSwapping } from "@/lib/patient-profile/v3/tab-set-swap";

export interface ObjectivePaneProps {
  /** Production mount only — omitted in unit tests so telemetry does not fire. */
  appointmentId?: string;
  hideHeader?: boolean;
}

export default function ObjectivePane({
  appointmentId,
  hideHeader = false,
}: ObjectivePaneProps): JSX.Element {
  const { state } = useRxForm();
  const { contentLocked } = useRxSectionLock();

  // Defer the heavy ObjectiveSection subtree (VitalsGrid + ExamSystemList +
  // TestResultsList + media) off the tab-add critical path. In the cockpit the
  // doctor's objective layout is warm (preloaded on the RxForm shell), so
  // ObjectiveSection otherwise mounts fully-hydrated with NO skeleton — its big
  // synchronous first render is what made adding Objective feel laggy vs the
  // lighter SOAP tabs. Paint the pane frame + a skeleton immediately, then mount
  // the real content on the next animation frame (after the add has painted).
  // Not when the `Rx pad | SOAP` switch swaps the whole tab set: that render
  // already runs off the click, and the placeholder only flashed (prescribe-pad).
  const tabSetSwapping = useTabSetSwapping();
  const [contentReady, setContentReady] = useState(() => tabSetSwapping);
  useEffect(() => {
    if (contentReady) return;
    const raf = requestAnimationFrame(() => setContentReady(true));
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only deferral
  }, []);

  useEffect(() => {
    if (!appointmentId) return;

    // One-shot guard lives inside trackCockpitV2RHistoryLanded — safe to call
    // on every mount; the second + later calls no-op.
    const { fields } = state;
    const exam = parseExam(fields.examinationFindings);
    const vitalsFilledCount =
      (fields.vitalsBpSystolic != null ? 1 : 0) +
      (fields.vitalsBpDiastolic != null ? 1 : 0) +
      (fields.vitalsHr != null ? 1 : 0) +
      (fields.vitalsTempC != null ? 1 : 0) +
      (fields.vitalsSpo2 != null ? 1 : 0) +
      (fields.vitalsWtKg != null ? 1 : 0) +
      (fields.vitalsHtCm != null ? 1 : 0);

    trackCockpitV2RHistoryLanded({
      appointmentId,
      vitalsFilledCount,
      hasGeneralExam: exam.general.trim().length > 0,
      hasSystemicExam: exam.systemic.trim().length > 0,
      hasTestResults: fields.testResults.trim().length > 0,
      hasBmi: fields.vitalsWtKg != null && fields.vitalsHtCm != null,
    });
    // Intentionally fire only on mount; the one-shot guard inside the tracker
    // ensures repeat mounts (e.g., template switches) don't re-fire.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="objective-pane">
      {!hideHeader ? (
        <PaneHeader title="Objective" titleId="cockpit-objective-title" />
      ) : null}
      {/* pt-0: any top padding on the scroll container paints content over the
          sticky section header (a "bleed" band above it). Use a scrolling
          spacer for breathing room instead.
          overflow-anchor:none: the collapse/scroll tweens own `scrollTop` during
          open/close — native scroll anchoring would inject competing corrections
          that make the close fold look brittle. */}
      <div className="min-h-0 flex-1 overflow-y-auto [overflow-anchor:none] px-4 pb-3 pt-0">
        <div className="h-3" aria-hidden />
        {contentReady ? (
          <ObjectiveSection heading={null} disabled={contentLocked} />
        ) : (
          <SoapSectionListSkeleton testId="objective-pane-mount-skeleton" rows={4} />
        )}
      </div>
    </div>
  );
}
