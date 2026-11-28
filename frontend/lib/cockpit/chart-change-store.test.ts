/**
 * Chart change review (cai-54). Accept uses the form reducer and marks the draft dirty.
 */

import { beforeEach, describe, expect, it } from "vitest";

import {
  createEmptyRxFormFields,
  rxFormReducer,
  type RxFormAction,
} from "@/components/cockpit/rx/RxFormContext";
import {
  acceptChartChanges,
  chartChangeOutcomeLine,
  chartChangeSnapshot,
  discardPendingChartChanges,
  directChartApplyEnabled,
  registerChartSenseTarget,
  resetChartChanges,
  setDirectChartApply,
  stageChartChanges,
  undoChartChanges,
} from "@/lib/cockpit/chart-change-store";
import type { ChartEditOperation } from "@/lib/cockpit/chart-edit-operations";

function harness(writable = true) {
  let state = {
    fields: createEmptyRxFormFields(),
    isDirty: false,
    isSaving: false,
    isSubmitting: false,
    lastSavedAt: null as string | null,
    submitError: null as string | null,
  };
  const dispatch = (action: RxFormAction): void => {
    state = rxFormReducer(state, action);
  };
  const stop = registerChartSenseTarget({
    appointmentId: "appt-1",
    patientId: "pat-1",
    token: "token",
    allowed: true,
    reason: "",
    writable,
    fields: () => state.fields,
    dispatch,
  });
  return {
    stop,
    read: () => state,
  };
}

const fever: ChartEditOperation = {
  op: "add",
  section: "complaints",
  value: { name: "Fever", duration: "3 days" },
  source: "doctor",
};

describe("chart change store", () => {
  beforeEach(() => {
    resetChartChanges();
    localStorage.clear();
  });

  it("accepts through the reducer and marks the draft dirty", () => {
    const kit = harness();
    stageChartChanges([fever], "I wrote what you said.");
    acceptChartChanges();
    expect(kit.read().fields.complaints.some((row) => row.name === "Fever")).toBe(true);
    expect(kit.read().isDirty).toBe(true);
    undoChartChanges();
    expect(kit.read().fields.complaints.some((row) => row.name === "Fever")).toBe(false);
    expect(kit.read().isDirty).toBe(true);
    kit.stop();
  });

  it("does not apply a locked visit, and drops pending rows on send", () => {
    const kit = harness(false);
    stageChartChanges([fever], "I wrote what you said.");
    acceptChartChanges();
    expect(kit.read().fields.complaints.some((row) => row.name === "Fever")).toBe(false);
    expect(kit.read().isDirty).toBe(false);
    kit.stop();

    const open = harness(true);
    stageChartChanges([fever], "I wrote what you said.");
    expect(discardPendingChartChanges()).toBe(true);
    expect(open.read().isDirty).toBe(false);
    open.stop();
  });

  it("keeps direct apply off until this browser turns it on", () => {
    expect(directChartApplyEnabled()).toBe(false);
  });

  it("applies a one-line change at once when auto-apply is on, and keeps undo", () => {
    const kit = harness();
    setDirectChartApply(true);
    stageChartChanges([fever], "I wrote what you said.", "turn-1");
    expect(kit.read().fields.complaints.some((row) => row.name === "Fever")).toBe(true);
    expect(chartChangeSnapshot().canUndo).toBe(true);
    expect(chartChangeOutcomeLine(chartChangeSnapshot().items)).toBe("Added 1");
    kit.stop();
  });
});
