/**
 * prescribe-pad pad-12: the `/` bar on the Prescribe page.
 */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RxCommandBar } from "@/components/cockpit/rx/command-bar/RxCommandBar";
import {
  registerRxHiddenSource,
  resetRxHiddenSourcesForTests,
  type RxHiddenTarget,
} from "@/components/cockpit/rx/command-bar/rx-hidden-set";
import { setPrescribePageOnScreen } from "@/lib/cockpit/prescribe-page-on-screen";
import { SUBJECTIVE_SECTION_LABELS } from "@/lib/cockpit/subjective-section-order";
import { VITALS_REGISTRY } from "@/lib/cockpit/vitals-schema";

const { replace, setField } = vi.hoisted(() => ({
  replace: vi.fn(),
  setField: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/appointments/appt-1",
  useSearchParams: () => new URLSearchParams("from=opd"),
  useRouter: () => ({ replace, push: vi.fn(), prefetch: vi.fn() }),
}));

vi.mock("@/components/cockpit/rx/RxFormContext", () => ({
  useRxForm: () => ({
    setField,
    state: { fields: { vitalsBpReadings: [], vitalsGlucoseReadings: [] } },
  }),
}));

vi.mock("@/lib/telemetry/rx-command-bar", () => ({
  rxCommandBarOpened: vi.fn(),
  rxCommandBarSearched: vi.fn(),
  rxCommandBarSelected: vi.fn(),
}));

const JUMP_PLACEHOLDER = "Jump, show, or set a vital…";

function spo2Label(): string {
  const def = VITALS_REGISTRY.find((v) => v.key === "vitalsSpo2");
  if (!def) throw new Error("vitalsSpo2 missing from VITALS_REGISTRY");
  return def.label;
}

async function openAndType(value: string) {
  fireEvent.keyDown(document.body, { key: "/", bubbles: true, cancelable: true });
  fireEvent.change(await screen.findByPlaceholderText(JUMP_PLACEHOLDER), {
    target: { value },
  });
}

describe("RxCommandBar on the Prescribe page (pad-12)", () => {
  beforeEach(() => {
    replace.mockReset();
    setField.mockReset();
    resetRxHiddenSourcesForTests();
    setPrescribePageOnScreen(true);
  });

  afterEach(() => {
    resetRxHiddenSourcesForTests();
    setPrescribePageOnScreen(false);
  });

  it("jump results name the Prescribe page, not a SOAP tab (PF-2)", async () => {
    render(<RxCommandBar />);
    await openAndType("spo2");
    expect(await screen.findByText(spo2Label())).toBeInTheDocument();
    expect(screen.getAllByText("Rx pad · Vitals").length).toBeGreaterThan(0);
    expect(screen.queryByText("Objective · Vitals")).not.toBeInTheDocument();
  });

  it("switching mode while open changes the wording", async () => {
    render(<RxCommandBar />);
    await openAndType("spo2");
    expect((await screen.findAllByText("Rx pad · Vitals")).length).toBeGreaterThan(0);
    act(() => setPrescribePageOnScreen(false));
    expect((await screen.findAllByText("Objective · Vitals")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Rx pad · Vitals")).not.toBeInTheDocument();
  });

  it("Show adds a section through the page's own source and jumps to it", async () => {
    const family: RxHiddenTarget = {
      kind: "section",
      pane: "subjective",
      section: "family_history",
      label: SUBJECTIVE_SECTION_LABELS.family_history,
    };
    const pageShow = vi.fn(() => true);
    registerRxHiddenSource("prescribe-page", { hidden: [family], show: pageShow });

    render(<RxCommandBar />);
    await openAndType("family");
    fireEvent.click(await screen.findByText("Show Family history"));

    expect(pageShow).toHaveBeenCalledWith(family);
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(
        "/dashboard/appointments/appt-1?from=opd&rxFocus=subjective.family_history",
        { scroll: false },
      ),
    );
  });

  it("setting a vital writes it and jumps to it (the page lands on it)", async () => {
    render(<RxCommandBar />);
    await openAndType("spo2 97");
    fireEvent.click(await screen.findByText(`Set ${spo2Label()} to 97`));
    expect(setField).toHaveBeenCalledWith("vitalsSpo2", 97);
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(
        "/dashboard/appointments/appt-1?from=opd&rxFocus=objective.vitals.vitalsSpo2",
        { scroll: false },
      ),
    );
  });
});
