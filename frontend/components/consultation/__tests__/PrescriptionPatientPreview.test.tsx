import type { ComponentProps } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PrescriptionPatientPreview, {
  letterheadPreviewModelFromRx,
} from "@/components/consultation/PrescriptionPatientPreview";
import type { PatientRxViewModel } from "@/components/ehr/patient-rx-view-model";
import { RX_ALSO_PRINT_STORAGE_KEY } from "@/lib/cockpit/rx-also-print";

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

vi.stubGlobal("ResizeObserver", ResizeObserverMock);

const viewModel: PatientRxViewModel = {
  doctorName: "Dr Test",
  doctorSpecialty: null,
  clinicName: null,
  clinicAddress: null,
  patientName: "Patient",
  visitDateLabel: null,
  cc: "cough",
  hopi: null,
  provisionalDiagnosis: null,
  investigations: null,
  advice: null,
  followUp: null,
  patientEducation: null,
  referral: null,
  medicines: [],
};

/** Radix DropdownMenu opens on pointerDown + click (jsdom). */
function openDropdown(trigger: Element) {
  fireEvent.pointerDown(trigger, {
    button: 0,
    ctrlKey: false,
    bubbles: true,
    cancelable: true,
  });
  fireEvent.click(trigger);
}

function renderCommitPreview(
  overrides: Partial<ComponentProps<typeof PrescriptionPatientPreview>> = {}
) {
  const onSendFinishAndPrint = vi.fn();
  const onSendAndFinish = vi.fn();
  const onSendRx = vi.fn();
  const onFinish = vi.fn();
  const onPrint = vi.fn();
  const onDownload = vi.fn();

  const view = render(
    <PrescriptionPatientPreview
      open
      onClose={vi.fn()}
      viewModel={viewModel}
      canSend
      canFinish
      canPrint
      onSendFinishAndPrint={onSendFinishAndPrint}
      onSendAndFinish={onSendAndFinish}
      onSendRx={onSendRx}
      onFinish={onFinish}
      onPrint={onPrint}
      onDownload={onDownload}
      {...overrides}
    />
  );

  return {
    onSendFinishAndPrint,
    onSendAndFinish,
    onSendRx,
    onFinish,
    onPrint,
    onDownload,
    unmount: view.unmount,
  };
}

describe("PrescriptionPatientPreview", () => {
  beforeEach(() => {
    window.localStorage.removeItem(RX_ALSO_PRINT_STORAGE_KEY);
  });

  it("shows where the QR code for the given guides prints, and nothing without guides", () => {
    const { unmount } = renderCommitPreview();
    expect(screen.queryByText("Scan for your guides")).toBeNull();
    unmount();

    renderCommitPreview({ viewModel: { ...viewModel, guideTitles: ["BP at home"] } });
    expect(screen.getAllByText("Scan for your guides").length).toBeGreaterThan(0);
    expect(screen.getAllByText("BP at home").length).toBeGreaterThan(0);
  });

  it("lists the guides that can be printed, with their pages", () => {
    const onPick = vi.fn();
    const guides = [
      { id: "g1", title: "Sugar diary", pages: 1, picked: false },
      { id: "g2", title: "Diet", pages: 4, picked: true },
      { id: "g3", title: "Old scan", pages: null, picked: true },
    ];
    const { unmount } = renderCommitPreview({ guidesOnPaper: { guides, onPick } });
    expect(screen.getByRole("checkbox", { name: "Diet, 4 pages" })).toBeChecked();
    const locked = screen.getByRole("checkbox", { name: /Old scan, locked file/ });
    expect(locked).toBeDisabled();
    expect(locked).not.toBeChecked();
    fireEvent.click(screen.getByRole("checkbox", { name: "Sugar diary, 1 page" }));
    expect(onPick).toHaveBeenCalledWith("g1", true);
    expect(screen.queryByRole("button", { name: "Print guides" })).toBeNull();
    unmount();

    const onPrintApart = vi.fn();
    renderCommitPreview({ guidesOnPaper: { guides, onPick, onPrintApart } });
    fireEvent.click(screen.getByRole("button", { name: "Print guides" }));
    expect(onPrintApart).toHaveBeenCalled();
  });

  it("ticks every guide at once, and none again", () => {
    const onPick = vi.fn();
    const guide = (id: string, picked: boolean, pages: number | null = 1) => ({
      id,
      title: id,
      pages,
      picked,
    });
    const all = () => screen.getByRole("checkbox", { name: /^Print all/ });
    const show = (guides: ReturnType<typeof guide>[]) =>
      renderCommitPreview({ guidesOnPaper: { guides, onPick } }).unmount;

    let unmount = show([guide("g1", false), guide("g2", true), guide("g3", false, null)]);
    expect(all()).toHaveAttribute("aria-checked", "mixed");
    fireEvent.click(all());
    expect(onPick.mock.calls).toEqual([["g1", true]]);
    unmount();

    onPick.mockClear();
    unmount = show([guide("g1", true), guide("g2", true), guide("g3", false, null)]);
    expect(all()).toBeChecked();
    fireEvent.click(all());
    expect(onPick.mock.calls).toEqual([
      ["g1", false],
      ["g2", false],
    ]);
    unmount();

    show([guide("g1", false), guide("g3", false, null)]);
    expect(screen.queryByRole("checkbox", { name: /^Print all/ })).toBeNull();
  });

  it("joins food timing and notes into medicine instructions", () => {
    const model = letterheadPreviewModelFromRx({
      ...viewModel,
      medicines: [
        {
          medicineName: "Salbutamol inhaler 100 mcg",
          dosage: "100 mcg",
          route: "Inhaled",
          routeCode: "inhaled",
          frequency: null,
          frequencyCode: "SOS",
          duration: null,
          durationValue: 14,
          durationUnit: "days",
          instructions: "2 puffs when wheezy. Shake well.",
          doseQty: 2,
          doseUnit: "puff",
          foodTiming: "after_food",
        },
      ],
    });

    expect(model.rx?.medicines?.[0]?.instructions).toBe(
      "After food — 2 puffs when wheezy. Shake well."
    );
  });

  it("prints a stored 1-0-1 schedule instead of the BID prose label", () => {
    const model = letterheadPreviewModelFromRx({
      ...viewModel,
      medicines: [
        {
          medicineName: "Pantoprazole",
          dosage: "40 mg",
          route: "Oral",
          routeCode: "oral",
          frequency: "1-0-1",
          frequencyCode: "BID",
          duration: "30 days",
          durationValue: 30,
          durationUnit: "days",
          instructions: null,
          doseQty: 1,
          doseUnit: "tab",
          foodTiming: null,
        },
      ],
    });

    expect(model.rx?.medicines?.[0]?.frequency).toBe("1-0-1");
  });

  it("forwards social history and custom sections onto the letterhead model", () => {
    const model = letterheadPreviewModelFromRx({
      ...viewModel,
      allergies: "Penicillin",
      hopi: "Throbbing for 2 days",
      socialHistory: "Non-smoker",
      customSubsections: [
        { title: "Travel history", body: "Visited Kerala", children: [] },
      ],
      assessmentCustomSections: [
        { title: "Risk notes", body: "No red flags", children: [] },
      ],
      planCustomSections: [
        { title: "Physio", body: "Neck stretches", children: [] },
      ],
    });

    expect(model.rx?.allergies).toBe("Penicillin");
    expect(model.rx?.hopi).toBe("Throbbing for 2 days");
    expect(model.rx?.socialHistory).toBe("Non-smoker");
    expect(model.rx?.customSubsections?.[0]?.title).toBe("Travel history");
    expect(model.rx?.assessmentCustomSections?.[0]?.title).toBe("Risk notes");
    expect(model.rx?.planCustomSections?.[0]?.title).toBe("Physio");
  });

  it("uses the live visit date for the generation credit", () => {
    const model = letterheadPreviewModelFromRx({
      ...viewModel,
      visitDateLabel: "10 Sept 2026",
    });

    expect(model.generatedAtLabel).toBe("10 Sept 2026");
  });

  it("renders peek-only without a commit bar", () => {
    render(
      <PrescriptionPatientPreview
        open
        onClose={vi.fn()}
        viewModel={viewModel}
      />
    );
    expect(
      screen.getByRole("dialog", { name: /review prescription/i })
    ).toBeInTheDocument();
    expect(screen.queryByTestId("rx-review-actions")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /print only/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /download pdf/i })
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /close/i })).toBeInTheDocument();
  });

  it("pins dialog height so the zoomed page cannot cover Send & finish", () => {
    renderCommitPreview();
    const shell = screen.getByRole("dialog", {
      name: /review prescription/i,
    }).firstElementChild;
    expect(shell?.className).toMatch(/h-\[94vh\]/);
    expect(shell?.className).toMatch(/overflow-hidden/);
    expect(
      screen.getByRole("button", { name: /^send & finish$/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /print only/i })
    ).toBeInTheDocument();
    expect(screen.getByTestId("letterhead-zoom-percent")).toHaveValue("150");
  });

  it("prints from the preview bar without sending", () => {
    const { onPrint, onSendAndFinish } = renderCommitPreview();

    fireEvent.click(screen.getByRole("button", { name: /print only/i }));
    expect(onPrint).toHaveBeenCalledTimes(1);
    expect(onSendAndFinish).not.toHaveBeenCalled();
  });

  it("downloads the PDF from the preview bar without sending", () => {
    const { onDownload, onSendAndFinish } = renderCommitPreview();

    fireEvent.click(screen.getByRole("button", { name: /download pdf/i }));
    expect(onDownload).toHaveBeenCalledTimes(1);
    expect(onSendAndFinish).not.toHaveBeenCalled();
  });

  it("sends and finishes from the primary button", () => {
    const { onSendAndFinish, onSendFinishAndPrint } = renderCommitPreview();

    expect(screen.getByTestId("rx-review-actions")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /send rx, finish & print/i })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^send & finish$/i }));
    expect(onSendAndFinish).toHaveBeenCalledTimes(1);
    expect(onSendFinishAndPrint).not.toHaveBeenCalled();
  });

  it("prints with send & finish when Also print is checked", () => {
    const { onSendAndFinish, onSendFinishAndPrint } = renderCommitPreview();

    fireEvent.click(screen.getByRole("checkbox", { name: /also print/i }));
    fireEvent.click(screen.getByRole("button", { name: /^send & finish$/i }));

    expect(onSendFinishAndPrint).toHaveBeenCalledTimes(1);
    expect(onSendAndFinish).not.toHaveBeenCalled();
  });

  it("keeps Also print checked on the next patient after it was selected", async () => {
    const first = renderCommitPreview();
    fireEvent.click(screen.getByRole("checkbox", { name: /also print/i }));
    first.unmount();

    const second = renderCommitPreview();
    const checkbox = screen.getByRole("checkbox", { name: /also print/i });
    await waitFor(() => {
      expect(checkbox).toHaveAttribute("data-state", "checked");
    });
    fireEvent.click(screen.getByRole("button", { name: /^send & finish$/i }));
    expect(second.onSendFinishAndPrint).toHaveBeenCalledTimes(1);
    expect(second.onSendAndFinish).not.toHaveBeenCalled();
  });

  it("keeps Also print unchecked after it was turned off", async () => {
    window.localStorage.setItem(RX_ALSO_PRINT_STORAGE_KEY, "1");
    renderCommitPreview();
    const checkbox = screen.getByRole("checkbox", { name: /also print/i });
    await waitFor(() => {
      expect(checkbox).toHaveAttribute("data-state", "checked");
    });
    fireEvent.click(checkbox);
    expect(checkbox).toHaveAttribute("data-state", "unchecked");
    expect(window.localStorage.getItem(RX_ALSO_PRINT_STORAGE_KEY)).toBe("0");
  });

  it("keeps send-only and finish-only in More", () => {
    const { onSendRx, onFinish } = renderCommitPreview();

    openDropdown(screen.getByRole("button", { name: /more actions/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /send rx only/i }));
    expect(onSendRx).toHaveBeenCalledTimes(1);

    openDropdown(screen.getByRole("button", { name: /more actions/i }));
    fireEvent.click(
      screen.getByRole("menuitem", { name: /finish without sending/i })
    );
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("never offers Stay / resume later — Done is the only commit path", () => {
    renderCommitPreview();
    expect(screen.queryByTestId("rx-leave-exit")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^stay$/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /leave — resume later/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^send & finish$/i })
    ).toBeInTheDocument();
  });

  it("hides finish and send combos when those gates are off", () => {
    render(
      <PrescriptionPatientPreview
        open
        onClose={vi.fn()}
        viewModel={viewModel}
        canSend={false}
        canFinish={false}
        canPrint
        onSendFinishAndPrint={vi.fn()}
        onSendAndFinish={vi.fn()}
        onSendRx={vi.fn()}
        onFinish={vi.fn()}
        onPrint={vi.fn()}
      />
    );
    expect(
      screen.queryByRole("button", { name: /send & finish/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /finish visit/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("checkbox", { name: /also print/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^print$/i })
    ).toBeInTheDocument();
  });
});

describe("letterheadPreviewModelFromRx medicines", () => {
  it("puts the form in front of the medicine name", () => {
    const model = letterheadPreviewModelFromRx({
      ...viewModel,
      medicines: [
        {
          medicineName: "Ceftriaxone",
          form: "injection",
          dosage: "1 g",
          route: null,
          routeCode: "IV",
          frequency: null,
          frequencyCode: "BID",
          duration: null,
          durationValue: 5,
          durationUnit: "days",
          instructions: null,
        },
      ],
    });
    expect(model.rx?.medicines?.[0]?.name).toBe("Inj Ceftriaxone");
  });
});
