/**
 * prescribe-pad — the Rx pad's Save-as-template and Templates buttons
 * (`visit_full`). Dummy values only.
 */

import { act, fireEvent, render as renderPlain, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RxFormProvider, createEmptyRxFormFields } from "@/components/cockpit/rx/RxFormContext";
import {
  PrescribeVisitTemplateButtons,
  RX_PAD_TEMPLATE_EMPTY_MESSAGE,
  RX_PAD_TEMPLATE_SAVE_FAILED_MESSAGE,
} from "@/components/cockpit/rx/prescribe/PrescribeVisitTemplateButtons";

const api = vi.hoisted(() => ({
  createRxTemplate: vi.fn(),
  listRxTemplates: vi.fn(),
  updateRxTemplate: vi.fn(),
}));
vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return { ...actual, ...api };
});
vi.mock("@/components/ehr/TemplatePicker", () => ({
  default: ({ open }: { open: boolean }) => (open ? <div data-testid="picker-open" /> : null),
}));

/** The buttons sit on an open visit, whose form Undo writes to. */
const render = (ui: ReactNode) =>
  renderPlain(
    <RxFormProvider
      appointmentId="appt-1"
      patientId="pat-1"
      token="test-token"
      entryMode="structured"
      initialFields={createEmptyRxFormFields()}
      autosaveEnabled={false}
      prescriptionIdRef={{ current: null }}
      onPrescriptionCreated={() => {}}
    >
      {ui}
    </RxFormProvider>,
  );

const alertSpy = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  api.listRxTemplates.mockResolvedValue({ data: { templates: [] } });
  vi.spyOn(window, "alert").mockImplementation(alertSpy);
  vi.spyOn(window, "prompt").mockReturnValue("Dummy fever visit");
});
afterEach(() => vi.restoreAllMocks());

describe("PrescribeVisitTemplateButtons", () => {
  it("says to write something first when the visit is empty, and saves nothing", () => {
    render(
      <PrescribeVisitTemplateButtons
        token="test-token"
        bulk={{ visitTemplatePayload: () => null, applyVisitTemplate: vi.fn() }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Save the whole visit as a template" }));
    expect(alertSpy).toHaveBeenCalledWith(RX_PAD_TEMPLATE_EMPTY_MESSAGE);
    expect(api.createRxTemplate).not.toHaveBeenCalled();
  });

  it("saves one visit_full template under the name given", async () => {
    api.createRxTemplate.mockResolvedValue({ data: { template: { id: "tpl-new" } } });
    render(
      <PrescribeVisitTemplateButtons
        token="test-token"
        bulk={{
          visitTemplatePayload: () => ({ scope: "visit_full", plan: { advice: "dummy" }, medicines: [] }),
          applyVisitTemplate: vi.fn(),
        }}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save the whole visit as a template" }));
    });
    expect(api.createRxTemplate).toHaveBeenCalledWith("test-token", {
      name: "Dummy fever visit",
      scope: "visit_full",
      plan: { advice: "dummy" },
      medicines: [],
    });
    expect(screen.getByTestId("prescribe-page-template-notice")).toHaveTextContent(
      "Rx pad template saved",
    );
  });

  it("says plainly when the save fails", async () => {
    api.createRxTemplate.mockRejectedValue(new Error("Invalid option: expected one of …"));
    render(
      <PrescribeVisitTemplateButtons
        token="test-token"
        bulk={{
          visitTemplatePayload: () => ({ scope: "visit_full", medicines: [] }),
          applyVisitTemplate: vi.fn(),
        }}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save the whole visit as a template" }));
    });
    expect(alertSpy).toHaveBeenCalledWith(RX_PAD_TEMPLATE_SAVE_FAILED_MESSAGE);
  });

  it("opens the Rx pad template list", () => {
    render(
      <PrescribeVisitTemplateButtons
        token="test-token"
        bulk={{ visitTemplatePayload: () => null, applyVisitTemplate: vi.fn() }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Rx pad templates" }));
    expect(screen.getByTestId("picker-open")).toBeInTheDocument();
  });
});
