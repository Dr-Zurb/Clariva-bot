/**
 * Halo Sense sheet (cai-61). Desktop sits beside the chart. A phone stays modal.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

import { ChartSenseHost } from "@/components/clinical-ai/ChartSenseHost";
import SideSheetHost from "@/components/patient-profile/SideSheetHost";
import { chartSenseTarget } from "@/lib/cockpit/chart-change-store";

vi.mock("@/lib/clinical-ai/enabled", () => ({
  isClinicalAiEnabled: () => true,
}));

vi.mock("@/lib/clinical-ai/client", () => ({
  fetchClinicalStatus: vi.fn(async () => ({ enabled: true, entry: "open" })),
  recordChartDecision: vi.fn(async () => undefined),
  subscribeClinicalStatusChanged: () => () => undefined,
  askChartSense: vi.fn(),
}));

vi.mock("@/components/cockpit/rx/useRxLock", () => ({
  useRxSectionLock: () => ({ contentLocked: false }),
}));

vi.mock("@/components/cockpit/rx/RxFormContext", () => ({
  useOptionalRxForm: () => ({
    appointmentId: "appt-1",
    patientId: "pat-1",
    token: "token",
    state: { fields: {} },
    dispatch: () => undefined,
  }),
  createEmptyRxFormFields: () => ({}),
}));

function match(phone: boolean): void {
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: phone,
    media: "",
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

async function open(): Promise<void> {
  render(
    <SideSheetHost>
      <ChartSenseHost showPane={() => undefined} />
    </SideSheetHost>,
  );
  await waitFor(() => expect(chartSenseTarget()?.allowed).toBe(true));
  window.dispatchEvent(new Event("chart-sense-open"));
}

describe("Halo Sense sheet", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("opens beside the chart on a desktop", async () => {
    match(false);
    await open();
    expect(await screen.findByRole("region", { name: "Halo Sense" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Close side sheet")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });

  it("stays full screen and modal on a phone", async () => {
    match(true);
    await open();
    expect(await screen.findByRole("dialog", { name: "Halo Sense" })).toBeInTheDocument();
    expect(screen.getByLabelText("Close side sheet")).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("hidden");
  });
});
