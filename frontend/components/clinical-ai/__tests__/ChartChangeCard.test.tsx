/**
 * Change card inside a Halo Sense reply (cai-60).
 */

import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";

import { ChartChangeCard } from "@/components/clinical-ai/ChartChangeCard";
import { ChartChangeList } from "@/components/clinical-ai/ChartChangeList";
import {
  createEmptyRxFormFields,
  rxFormReducer,
  type RxFormAction,
} from "@/components/cockpit/rx/RxFormContext";
import {
  chartChangeSnapshot,
  registerChartSenseTarget,
  resetChartChanges,
  settledChartSets,
  stageChartChanges,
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
  const decisions: { action: string; section: string; count: number }[] = [];
  const stop = registerChartSenseTarget({
    appointmentId: "appt-1",
    patientId: "pat-1",
    token: "token",
    allowed: true,
    reason: "",
    writable,
    fields: () => state.fields,
    dispatch: (action: RxFormAction) => {
      state = rxFormReducer(state, action);
    },
    onDecision: (event) => decisions.push(event),
  });
  return { stop, decisions, read: () => state };
}

const fever: ChartEditOperation = {
  op: "add",
  section: "complaints",
  value: { name: "Fever", duration: "3 days" },
  source: "doctor",
};
const medicine: ChartEditOperation = {
  op: "change",
  section: "medicines",
  itemId: "missing",
  value: { name: "Metformin", strengthValue: 500, strengthUnit: "mg", frequencyCode: "BID" },
  expected: { name: "Metformin" },
  source: "doctor",
};
const cbc: ChartEditOperation = {
  op: "remove",
  section: "investigations",
  itemId: "cbc",
  expected: { label: "CBC" },
  source: "draft",
};

describe("change card", () => {
  beforeEach(() => {
    resetChartChanges();
    localStorage.clear();
  });

  it("lists rows in chart order, with old then new for a change", () => {
    const kit = harness();
    stageChartChanges([cbc, medicine, fever], "I wrote what you said.", "turn-1");
    render(<ChartChangeCard live />);
    expect(screen.getByText("3 changes")).toBeInTheDocument();
    const items = screen.getAllByRole("listitem").map((item) => item.textContent ?? "");
    expect(items[0]).toContain("Complaint");
    expect(items[0]).toContain("Fever");
    expect(items[1]).toContain("Test");
    expect(items[1]).toContain("Remove CBC");
    expect(items[2]).toContain("Medicine");
    expect(items[2]).toContain("Metformin → Metformin 500 mg BID");
    kit.stop();
  });

  it("accepts all, undoes, and reports section and count only", () => {
    const kit = harness();
    stageChartChanges([fever], "I wrote what you said.", "turn-1");
    render(
      <div>
        <ChartChangeList sections={["complaints"]} />
        <ChartChangeCard live />
      </div>,
    );
    fireEvent.click(within(screen.getByTestId("chart-change-card")).getByRole("button", { name: "Accept all" }));
    expect(screen.getByText("Added 1")).toBeInTheDocument();
    expect(kit.read().fields.complaints.some((row) => row.name === "Fever")).toBe(true);
    expect(screen.getByText(/accepted/)).toBeInTheDocument();
    expect(kit.decisions).toEqual([{ action: "accept", section: "complaints", count: 1 }]);
    expect(JSON.stringify(kit.decisions)).not.toContain("Fever");
    fireEvent.click(within(screen.getByTestId("chart-change-card")).getByRole("button", { name: "Undo" }));
    expect(screen.getByText("1 change")).toBeInTheDocument();
    expect(kit.read().fields.complaints.some((row) => row.name === "Fever")).toBe(false);
    kit.stop();
  });

  it("marks a stale row and a locked visit inside the card", () => {
    const open = harness();
    stageChartChanges([medicine], "Change metformin.", "turn-1");
    const view = render(<ChartChangeCard live />);
    fireEvent.click(screen.getByRole("button", { name: /Accept Medicine/ }));
    expect(screen.getByText(/the chart changed/)).toBeInTheDocument();
    open.stop();
    view.unmount();

    resetChartChanges();
    const locked = harness(false);
    stageChartChanges([fever], "I wrote what you said.", "turn-2");
    render(<ChartChangeCard live />);
    fireEvent.click(screen.getByRole("button", { name: "Accept all" }));
    expect(screen.getByText("This visit is locked.")).toBeInTheDocument();
    locked.stop();
  });

  it("keeps an earlier card as replaced when the next set arrives", () => {
    const kit = harness();
    stageChartChanges([fever], "First.", "turn-1");
    stageChartChanges([cbc], "Second.", "turn-2");
    render(<ChartChangeCard live={false} settledLine={settledChartSets()[0]?.line} />);
    expect(screen.getByText("Replaced by your next message")).toBeInTheDocument();
    expect(chartChangeSnapshot().turnId).toBe("turn-2");
    expect(chartChangeSnapshot().items).toHaveLength(1);
    kit.stop();
  });

  it("edits a row before accept and updates the in-chart row", () => {
    const kit = harness();
    stageChartChanges([fever], "I wrote what you said.", "turn-1");
    render(
      <div>
        <ChartChangeList sections={["complaints"]} />
        <ChartChangeCard live />
      </div>,
    );
    fireEvent.change(screen.getByRole("textbox", { name: /Complaint Fever/ }), { target: { value: "Cough" } });
    expect(screen.getByRole("textbox", { name: "complaints add" })).toHaveValue("Cough");
    kit.stop();
  });

  it("shows a quiet not-in-catalog hint and still accepts the row", () => {
    const kit = harness();
    stageChartChanges(
      [{ op: "add", section: "medicines", value: { name: "Brandx", notInCatalog: true }, source: "doctor" }],
      "Brandx",
      "turn-1",
    );
    render(<ChartChangeCard live />);
    expect(screen.getByText("not in catalog")).toBeInTheDocument();
    expect(screen.getByText("Not in the catalog.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Accept Medicine Brandx/ }));
    expect(chartChangeSnapshot().items[0]?.state).toBe("accepted");
    kit.stop();
  });
});
