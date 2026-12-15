/**
 * Opens AxoAid on the visit (cai-52).
 * The sheet is the default. A pane is available through Layouts.
 * The choice is remembered on this browser.
 */

"use client";

import { useEffect, useRef } from "react";

import { ChartSensePanel, chartHostPreference } from "@/components/clinical-ai/ChartSensePanel";
import { useOptionalSideSheet } from "@/components/patient-profile/SideSheetHost";
import { fetchClinicalStatus, recordChartDecision, subscribeClinicalStatusChanged } from "@/lib/clinical-ai/client";
import { isClinicalAiEnabled } from "@/lib/clinical-ai/enabled";
import { clearChartChat, setChartPatient } from "@/lib/cockpit/chart-chat-store";
import {
  chartSenseTarget,
  registerChartSenseTarget,
  requestOpenChartSense,
  useChartChanges,
  useChartSenseTarget,
  type ChartSenseTarget,
} from "@/lib/cockpit/chart-change-store";
import {
  createEmptyRxFormFields,
  useOptionalRxForm,
  type RxFormAction,
  type RxFormFields,
} from "@/components/cockpit/rx/RxFormContext";
import { useKeptExamCards } from "@/components/cockpit/rx/inputs/useExamCards";
import { useRxSectionLock } from "@/components/cockpit/rx/useRxLock";
import { registerCommand } from "@/lib/patient-profile/command-registry";

export function ChartSenseHost({ showPane }: { showPane: (paneId: string) => void }): JSX.Element | null {
  const form = useOptionalRxForm();
  const sheet = useOptionalSideSheet();
  const { contentLocked } = useRxSectionLock();
  const changes = useChartChanges();
  const target = useChartSenseTarget();
  const formRef = useRef(form);
  formRef.current = form;
  const keptExamCards = useKeptExamCards();
  const keptExamCardsRef = useRef(keptExamCards);
  keptExamCardsRef.current = keptExamCards;
  const sheetRef = useRef(sheet);
  sheetRef.current = sheet;
  const showPaneRef = useRef(showPane);
  showPaneRef.current = showPane;

  useEffect(() => {
    setChartPatient(form?.patientId ?? "");
  }, [form?.patientId]);

  useEffect(() => () => clearChartChat(), []);

  useEffect(() => {
    const rawAppointmentId = form?.appointmentId;
    const rawPatientId = form?.patientId;
    const rawToken = form?.token;
    if (!rawAppointmentId || !rawPatientId || !rawToken) return;
    // Fresh consts so the nested publish keeps a string type.
    const appointmentId = rawAppointmentId;
    const patientId = rawPatientId;
    const token = rawToken;
    let cancel = false;
    let unregister = (): void => undefined;
    const publish = (next: ChartSenseTarget): void => {
      unregister();
      unregister = registerChartSenseTarget(next);
    };
    const fields = (): RxFormFields => formRef.current?.state.fields ?? createEmptyRxFormFields();
    const dispatch = (action: RxFormAction): void => {
      formRef.current?.dispatch(action);
    };
    const onDecision: ChartSenseTarget["onDecision"] = (event) => {
      void recordChartDecision(token, event).catch(() => undefined);
    };
    function publishStatus(allowed: boolean, reason: string): void {
      publish({
        appointmentId,
        patientId,
        token,
        allowed,
        reason,
        writable: !contentLocked,
        fields,
        keptExamCards: () => keptExamCardsRef.current,
        dispatch,
        onDecision,
      });
    }
    publishStatus(false, "Clinical AI is off.");
    function load(): void {
      if (!isClinicalAiEnabled()) return;
      void fetchClinicalStatus(token)
        .then((status) => {
          if (cancel) return;
          const allowed = status.enabled && status.entry === "open";
          publishStatus(
            allowed,
            !status.enabled
              ? "Clinical AI is off."
              : status.entry === "agreement_required"
                ? "Agree to clinical AI before asking on a visit."
                : "",
          );
        })
        .catch(() => {
          if (cancel) return;
          publishStatus(false, "Clinical AI is not available right now.");
        });
    }
    load();
    const stop = subscribeClinicalStatusChanged(load);
    return () => {
      cancel = true;
      stop();
      unregister();
    };
  }, [contentLocked, form?.appointmentId, form?.patientId, form?.token]);

  useEffect(() => {
    if (!target) return;
    return registerCommand({
      id: "chart-sense",
      label: "AxoAid on this visit",
      keywords: ["chart", "sense", "halo", "write"],
      shortcutHint: "⌘K",
      group: "Other",
      enabled: () => chartSenseTarget()?.allowed === true,
      action: () => requestOpenChartSense(),
    });
  }, [target]);

  useEffect(() => {
    function open(): void {
      const current = chartSenseTarget();
      if (!current?.allowed || !formRef.current) return;
      if (chartHostPreference() === "pane") {
        showPaneRef.current("halo-sense");
        return;
      }
      const side = sheetRef.current;
      if (!side) return;
      const phone = window.matchMedia("(max-width: 640px)").matches;
      const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      side.open({
        id: "chart-sense",
        title: "AxoAid",
        defaultWidth: phone ? window.innerWidth : 480,
        // A phone stays full screen and modal. A desktop sits beside the chart.
        overlay: phone,
        onClosed: () => opener?.focus(),
        content: (
          <ChartSensePanel
            onUsePane={() => {
              sheetRef.current?.close();
              showPaneRef.current("halo-sense");
            }}
          />
        ),
      });
    }
    window.addEventListener("chart-sense-open", open);
    return () => window.removeEventListener("chart-sense-open", open);
  }, []);

  if (!changes.notice) return null;
  return (
    <p role="status" className="border-b bg-amber-50 px-3 py-1 text-sm text-amber-950">
      {changes.notice}
    </p>
  );
}
