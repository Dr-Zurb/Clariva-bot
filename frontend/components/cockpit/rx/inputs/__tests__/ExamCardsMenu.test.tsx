import { useState } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExamSystemList } from "@/components/cockpit/rx/inputs/ExamSystemList";
import { PrescriptionFormShellProvider } from "@/components/cockpit/rx/PrescriptionFormShellContext";
import type { RxFormProviderSetup } from "@/components/cockpit/rx/useRxFormProviderSetup";
import {
  RxFormProvider,
  buildRxPayload,
  createEmptyRxFormFields,
  useRxForm,
} from "@/components/cockpit/rx/RxFormContext";
import * as api from "@/lib/api";
import { applyExamText } from "@/lib/cockpit/apply-exam-text";
import type { ExamCardSettings } from "@/lib/cockpit/exam-cards-page";
import type { ExamSystemFinding } from "@/types/prescription";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  patchDoctorSettings: vi.fn(),
}));

const patch = vi.mocked(api.patchDoctorSettings);
const prescriptionIdRef = { current: null as string | null };
let fields = createEmptyRxFormFields();

function Probe() {
  fields = useRxForm().state.fields;
  return null;
}

/** The visit page, which read the doctor's settings. */
function Page({
  specialty,
  saved = [],
  examFindings = [],
  disabled = false,
}: {
  specialty: string | null;
  saved?: string[];
  examFindings?: ExamSystemFinding[];
  disabled?: boolean;
}) {
  const [examCardSettings, setExamCardSettings] = useState<ExamCardSettings | null>({
    saved,
    specialty,
  });
  return (
    <PrescriptionFormShellProvider
      value={{ examCardSettings, setExamCardSettings } as unknown as RxFormProviderSetup}
    >
      <RxFormProvider
        appointmentId="appt-1"
        patientId="pat-1"
        token="test-token"
        entryMode="structured"
        initialFields={{ ...createEmptyRxFormFields(), examFindings }}
        autosaveEnabled={false}
        prescriptionIdRef={prescriptionIdRef}
        onPrescriptionCreated={() => {}}
        consultationType="in_clinic"
      >
        <ExamSystemList disabled={disabled} />
        <Probe />
      </RxFormProvider>
    </PrescriptionFormShellProvider>
  );
}

const tap = (testId: string) => fireEvent.click(screen.getByTestId(testId));
const openMenu = () => tap("exam-cards-trigger");
const menu = () => screen.getByTestId("exam-cards-menu");
const cards = () =>
  screen
    .getAllByTestId(/^exam-system-card-/)
    .map((card) => card.getAttribute("data-testid")!.replace("exam-system-card-", ""));
const written = () => fields.examFindings.map((row) => [row.systemId, row.status]);
/** Longer than the panel waits before it saves. */
const SAVE_WAIT_MS = 600;
const pastTheSave = () => act(() => new Promise((done) => setTimeout(done, SAVE_WAIT_MS)));
const expectSaved = (cards: string[]) =>
  waitFor(() => expect(patch.mock.calls.at(-1)?.[1]).toEqual({ exam_cards: cards }), {
    timeout: 5000,
  });

function type(text: string) {
  const box = screen.getByTestId("exam-capture-input");
  fireEvent.change(box, { target: { value: text } });
  fireEvent.keyDown(box, { key: "Enter" });
}

beforeEach(() => {
  patch.mockReset();
  patch.mockResolvedValue({ data: { settings: {} } } as never);
});

describe("the cards a doctor starts with", () => {
  it("is the five systems for a general physician, as before", () => {
    render(<Page specialty="General Physician" />);
    expect(cards()).toEqual(["general", "cvs", "resp", "abd", "cns", "additional_notes"]);
  });

  it("is skin and General for a dermatologist", () => {
    render(<Page specialty="Dermatology" />);
    expect(cards()).toEqual(["skin", "general", "additional_notes"]);
    expect(screen.getByTestId("exam-summary-counts")).toHaveTextContent(
      "0 normal · 0 abnormal · 2 not examined",
    );
  });

  it("is the doctor's own list once they have one, whatever the speciality", () => {
    render(<Page specialty="Dermatology" saved={["cvs", "not_a_card", "ent", "cvs"]} />);
    expect(cards()).toEqual(["cvs", "ent", "additional_notes"]);
  });

  it("saves nothing by itself", async () => {
    render(<Page specialty="Dermatology" />);
    openMenu();
    await pastTheSave();
    expect(patch).not.toHaveBeenCalled();
  });
});

describe("the panel", () => {
  it("lists every card once, and no longer needs the Add buttons", () => {
    render(<Page specialty="General Physician" />);
    expect(screen.queryByText(/^Add /)).toBeNull();
    openMenu();
    expect(
      within(menu())
        .getAllByTestId(/^exam-cards-row-/)
        .map((row) => row.getAttribute("data-testid")!.replace("exam-cards-row-", "")),
    ).toEqual(["general", "cvs", "resp", "abd", "cns", "skin", "ent", "joints"]);
  });

  it("keeps a card on the page for every visit, at the bottom", async () => {
    render(<Page specialty="General Physician" />);
    openMenu();
    tap("exam-cards-keep-skin");
    expect(cards()).toEqual(["general", "cvs", "resp", "abd", "cns", "skin", "additional_notes"]);
    await expectSaved(["general", "cvs", "resp", "abd", "cns", "skin"]);
  });

  it("hides a card and moves one, and saves once for both", async () => {
    render(<Page specialty="General Physician" />);
    openMenu();
    tap("exam-cards-hide-cns");
    tap("exam-cards-up-abd");
    expect(cards()).toEqual(["general", "cvs", "abd", "resp", "additional_notes"]);
    expect(screen.getByTestId("exam-cards-announcement")).toHaveTextContent(
      "Abdomen moved to place 3 of 4.",
    );
    await expectSaved(["general", "cvs", "abd", "resp"]);
    expect(patch).toHaveBeenCalledTimes(1);
  });

  it("keeps the keyboard at the card that was just changed", () => {
    render(<Page specialty="General Physician" />);
    openMenu();
    tap("exam-cards-hide-cvs");
    expect(screen.getByTestId("exam-cards-keep-cvs")).toHaveFocus();
    tap("exam-cards-keep-cvs");
    expect(screen.getByTestId("exam-cards-hide-cvs")).toHaveFocus();
    // The first place has no way up, so the way down is next.
    tap("exam-cards-up-resp");
    expect(screen.getByTestId("exam-cards-down-resp")).toHaveFocus();
    tap("exam-cards-reset");
    expect(screen.getByTestId("exam-cards-reset-cancel")).toHaveFocus();
    tap("exam-cards-reset-cancel");
    expect(screen.getByTestId("exam-cards-reset")).toHaveFocus();
  });

  it("never hides the last card", () => {
    render(<Page specialty={null} saved={["skin"]} />);
    openMenu();
    expect(screen.getByTestId("exam-cards-hide-skin")).toBeDisabled();
  });

  it("goes back to the starting cards after a question", async () => {
    render(<Page specialty="Dermatology" saved={["cvs"]} />);
    openMenu();
    tap("exam-cards-reset");
    expect(menu()).toHaveTextContent("Put back the starting cards for Dermatology?");
    expect(cards()).toEqual(["cvs", "additional_notes"]);
    tap("exam-cards-reset-confirm");
    expect(cards()).toEqual(["skin", "general", "additional_notes"]);
    await expectSaved([]);
  });

  it("says when the save fails, and tries again", async () => {
    patch.mockRejectedValueOnce(new Error("offline"));
    render(<Page specialty="General Physician" />);
    openMenu();
    tap("exam-cards-hide-cns");
    expect(await within(menu()).findByRole("alert", {}, { timeout: 5000 })).toHaveTextContent(
      "Could not save.",
    );
    expect(cards()).not.toContain("cns");
    fireEvent.click(screen.getByText("Try again"));
    await waitFor(() => expect(within(menu()).queryByRole("alert")).toBeNull());
    expect(patch).toHaveBeenCalledTimes(2);
  });

  it("saves a change that was still waiting when the doctor leaves", async () => {
    const { unmount } = render(<Page specialty="General Physician" />);
    openMenu();
    tap("exam-cards-hide-cns");
    expect(patch).not.toHaveBeenCalled();
    unmount();
    await expectSaved(["general", "cvs", "resp", "abd"]);
  });

  it("is not there on a visit that is closed", () => {
    render(<Page specialty="General Physician" disabled />);
    expect(screen.queryByTestId("exam-cards-trigger")).toBeNull();
  });
});

describe("a card for this visit only", () => {
  it("opens the card, closes the panel and saves nothing", async () => {
    render(<Page specialty="General Physician" />);
    openMenu();
    tap("exam-cards-visit-joints");
    expect(screen.queryByTestId("exam-cards-menu")).toBeNull();
    expect(screen.getByTestId("exam-toggle-joints")).toHaveAttribute("aria-expanded", "true");
    await pastTheSave();
    expect(screen.getByTestId("exam-toggle-joints")).toHaveFocus();
    expect(patch).not.toHaveBeenCalled();
  });

  it("stays when it is closed, says so, and can be taken off", () => {
    render(<Page specialty="General Physician" />);
    openMenu();
    tap("exam-cards-visit-skin");
    tap("exam-toggle-skin");
    expect(screen.getByTestId("exam-toggle-skin")).toHaveTextContent("This visit only");
    openMenu();
    tap("exam-cards-remove-skin");
    expect(cards()).not.toContain("skin");
  });
});

describe("a card with something written", () => {
  const rash = applyExamText([], "rash over trunk").examFindings;

  it("shows even though the doctor does not keep it", () => {
    render(<Page specialty="General Physician" examFindings={rash} />);
    expect(cards()).toContain("skin");
    openMenu();
    expect(screen.getByTestId("exam-cards-row-skin")).toHaveTextContent("something is written");
    expect(screen.queryByTestId("exam-cards-remove-skin")).toBeNull();
  });

  it("stays, with what is written, when it is hidden", () => {
    render(<Page specialty="Dermatology" examFindings={rash} />);
    openMenu();
    tap("exam-cards-hide-skin");
    expect(cards()).toEqual(["general", "skin", "additional_notes"]);
    expect(fields.examFindings).toEqual(rash);
    expect(buildRxPayload(fields, {}).examinationFindings).toBe(
      "Skin, hair and nails: Rash (Trunk)",
    );
  });

  it("opens from the typing box on a page that does not have the card", () => {
    render(<Page specialty="Dermatology" />);
    type("chest b/l wheeze");
    expect(cards()).toEqual(["skin", "general", "resp", "additional_notes"]);
  });
});

describe("what is called normal", () => {
  it("is only the cards on the page, with the button", () => {
    render(<Page specialty="Dermatology" />);
    tap("exam-mark-all-normal");
    expect(written()).toEqual([
      ["skin", "normal"],
      ["general", "normal"],
    ]);
  });

  it("is only the cards the doctor keeps, with “rest normal”", () => {
    render(<Page specialty="Dermatology" />);
    type("scaly plaque both elbows, rest normal");
    expect(written()).toEqual([
      ["skin", "abnormal"],
      ["general", "normal"],
    ]);
  });

  it("does not include a card added for this visit, with “rest normal”", () => {
    render(<Page specialty="Dermatology" />);
    openMenu();
    tap("exam-cards-visit-ent");
    type("rest normal");
    expect(written().map(([id]) => id)).not.toContain("ent");
  });

  it("is the heart, chest, abdomen and nerves when the doctor says “systemic”", () => {
    render(<Page specialty="Dermatology" />);
    type("systemic examination normal");
    expect(written()).toEqual([
      ["cvs", "normal"],
      ["resp", "normal"],
      ["abd", "normal"],
      ["cns", "normal"],
    ]);
  });

  it("is a system the doctor names, even when its card is hidden", () => {
    render(<Page specialty="Dermatology" />);
    type("CVS normal");
    expect(written()).toEqual([["cvs", "normal"]]);
  });
});
