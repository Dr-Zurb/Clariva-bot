import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ExamSystemList } from "@/components/cockpit/rx/inputs/ExamSystemList";
import {
  RxFormProvider,
  buildRxPayload,
  createEmptyRxFormFields,
  rxFormFieldsFromPrescription,
  useRxForm,
} from "@/components/cockpit/rx/RxFormContext";
import { applyExamText } from "@/lib/cockpit/apply-exam-text";
import type { ExamSystemFinding, PrescriptionWithRelations } from "@/types/prescription";

const prescriptionIdRef = { current: null as string | null };
let fields = createEmptyRxFormFields();

function Probe() {
  fields = useRxForm().state.fields;
  return null;
}

function show(examFindings: ExamSystemFinding[] = [], consultationType = "in_clinic", disabled = false) {
  return render(
    <RxFormProvider
      appointmentId="appt-1"
      patientId="pat-1"
      token="test-token"
      entryMode="structured"
      initialFields={{ ...createEmptyRxFormFields(), examFindings }}
      autosaveEnabled={false}
      prescriptionIdRef={prescriptionIdRef}
      onPrescriptionCreated={() => {}}
      consultationType={consultationType}
    >
      <ExamSystemList disabled={disabled} />
      <Probe />
    </RxFormProvider>,
  );
}

const tap = (testId: string) => fireEvent.click(screen.getByTestId(testId));
/** Exam cards → This visit. */
function addCard(systemId: string) {
  tap("exam-cards-trigger");
  tap(`exam-cards-visit-${systemId}`);
}
const skin = () => fields.examFindings.find((row) => row.systemId === "skin");
const printed = (consultationType = "in_clinic") =>
  buildRxPayload(fields, { consultationType }).examinationFindings;

describe("the skin card", () => {
  it("is hidden until it is added for the visit", () => {
    show();
    expect(screen.queryByTestId("exam-toggle-skin")).toBeNull();
    addCard("skin");
    expect(screen.getByTestId("exam-skin-system-body")).toBeInTheDocument();
    expect(fields.examFindings).toEqual([]);
  });

  it("goes away when it is emptied and closed, if nobody asked for it", async () => {
    show(applyExamText([], "rash over trunk").examFindings);
    tap("exam-toggle-skin");
    tap("exam-skin-rash-remove");
    expect(screen.getByTestId("exam-skin-system-body")).toBeInTheDocument();
    tap("exam-done-skin");
    expect(screen.queryByTestId("exam-toggle-skin")).toBeNull();
    await act(() => new Promise((done) => requestAnimationFrame(() => done())));
    expect(screen.getByTestId("exam-cards-trigger")).toHaveFocus();
  });

  it("is there when the visit has a skin finding", () => {
    show(applyExamText([], "rash over trunk").examFindings);
    expect(screen.getByTestId("exam-toggle-skin")).toHaveTextContent("Rash");
  });

  it("cannot be added to a visit that is closed", () => {
    show([], "in_clinic", true);
    expect(screen.queryByTestId("exam-cards-trigger")).toBeNull();
  });

  it("picks a finding, opens its details and prints them in the card's order", () => {
    show();
    addCard("skin");
    tap("exam-finding-skin-plaque");
    tap("exam-skin-plaque-surface-scaly");
    tap("exam-skin-plaque-site-elbows");
    tap("exam-skin-plaque-side-both-sides");
    tap("exam-skin-plaque-colour-red");
    tap("exam-skin-plaque-edge-clear-edge");
    expect(printed()).toBe(
      "Skin, hair and nails: Plaque (Elbows, Both sides, Red, Scaly, Clear edge)",
    );
    expect(within(screen.getByTestId("exam-skin-plaque-row")).getByText("Plaque")).toBeVisible();
  });

  it("takes off a finding with a second tap only when no details would be lost", () => {
    show();
    addCard("skin");
    tap("exam-finding-skin-rash");
    tap("exam-finding-skin-rash");
    expect(skin()).toBeUndefined();

    tap("exam-finding-skin-rash");
    tap("exam-skin-rash-site-trunk");
    tap("exam-finding-skin-rash");
    expect(skin()?.findings).toEqual([{ findingId: "rash", attributes: { site: "Trunk" } }]);
    tap("exam-skin-rash-remove");
    expect(skin()).toBeUndefined();
  });

  it("names a finding by its type", () => {
    show();
    addCard("skin");
    tap("exam-finding-skin-skin_ulcer");
    expect(printed()).toBe("Skin, hair and nails: Ulcer / wound");
    tap("exam-skin-skin_ulcer-type-wound");
    tap("exam-skin-skin_ulcer-site-feet");
    expect(printed()).toBe("Skin, hair and nails: Wound (Feet)");
  });

  it("is counted, and marked normal with the rest, only while it is on the page", () => {
    show();
    tap("exam-mark-all-normal");
    expect(fields.examFindings.map((row) => row.systemId)).not.toContain("skin");
    addCard("skin");
    tap("exam-mark-all-normal");
    expect(skin()?.status).toBe("normal");
    expect(fields.examFindings).toHaveLength(6);
  });

  it("does not claim more than can be seen on a video visit", () => {
    show([{ systemId: "skin", status: "normal", findings: [], notes: null }], "video");
    expect(printed("video")).toContain("Skin, hair and nails: Normal on inspection");
    expect(printed()).toBe("Skin, hair and nails: Normal");
  });
});

describe("the ear, nose and throat card", () => {
  it("is added apart from the skin card", () => {
    show();
    addCard("ent");
    expect(screen.getByTestId("exam-ent-system-body")).toBeInTheDocument();
    expect(screen.queryByTestId("exam-toggle-skin")).toBeNull();
  });

  it("picks a finding, opens its details and prints them in the card's order", () => {
    show();
    addCard("ent");
    tap("exam-finding-ent-tonsils_enlarged");
    tap("exam-ent-tonsils_enlarged-look-pus-spots");
    tap("exam-ent-tonsils_enlarged-side-both-sides");
    tap("exam-ent-tonsils_enlarged-grade-grade-2");
    expect(printed()).toBe(
      "Ear, nose and throat: Tonsils enlarged (Grade 2, Both sides, Pus spots)",
    );
  });

  it("does not print the button's name when the drum looks different", () => {
    show();
    addCard("ent");
    tap("exam-finding-ent-eardrum");
    tap("exam-ent-eardrum-side-left");
    expect(printed()).toBe("Ear, nose and throat: Eardrum red or bulging (Left)");
    tap("exam-ent-eardrum-look-pulled-in");
    expect(printed()).toBe("Ear, nose and throat: Eardrum (Left, Pulled in)");
  });

  it("is marked normal with the rest only while it is on the page", () => {
    show();
    tap("exam-mark-all-normal");
    expect(fields.examFindings.map((row) => row.systemId)).not.toContain("ent");
  });
});

describe("the joints card", () => {
  const knees = () =>
    fields.examFindings
      .find((row) => row.systemId === "joints")!
      .findings!.map(({ attributes }) => attributes);

  it("prints the joint with its side and what was found", () => {
    show();
    addCard("joints");
    tap("exam-finding-joints-knee");
    // Only the joint is picked, so there is nothing to print yet.
    expect(printed() ?? "").toBe("");
    tap("exam-joints-knee-side-right");
    expect(printed() ?? "").toBe("");
    tap("exam-joints-knee-look-swelling");
    tap("exam-joints-knee-feel-fluid");
    tap("exam-joints-knee-movement-painful");
    fireEvent.change(screen.getByTestId("exam-joints-knee-range"), { target: { value: "0-90" } });
    expect(printed()).toBe(
      "Joints and spine: Right knee (Swelling, Fluid, Movement painful, 0-90)",
    );
  });

  it("gives the other side its own row, and swaps the two together", () => {
    show(applyExamText([], "rt knee swelling").examFindings);
    tap("exam-toggle-joints");
    expect(screen.getByTestId("exam-joints-knee-add-row")).toHaveTextContent("left knee");
    tap("exam-joints-knee-add-row");
    expect(screen.queryByTestId("exam-joints-knee-add-row")).toBeNull();
    tap("exam-joints-knee-2-feel-crepitus");
    expect(printed()).toBe("Joints and spine: Right knee (Swelling); Left knee (Crepitus)");
    expect(screen.queryByTestId("exam-joints-knee-2-side-both-sides")).toBeNull();
    tap("exam-joints-knee-2-side-right");
    expect(knees()).toEqual([
      { side: "Left", look: "Swelling" },
      { side: "Right", feel: "Crepitus" },
    ]);
  });

  it("ticks tender when the tender place is picked, and clears it again", () => {
    show();
    addCard("joints");
    tap("exam-finding-joints-knee");
    tap("exam-joints-knee-tenderAt-inner-side");
    expect(knees()).toEqual([{ feel: "Tender", tenderAt: "Inner side" }]);
    tap("exam-joints-knee-feel-tender");
    expect(printed() ?? "").toBe("");
  });

  it("is filled from the box as it is by hand", () => {
    show(applyExamText([], "Rt knee: swelling, warm, fluid +, ROM painful 0-90. Lt knee: crepitus").examFindings);
    expect(printed()).toBe(
      "Joints and spine: Right knee (Swelling, Warm, Fluid, Movement painful, 0-90); Left knee (Crepitus)",
    );
    expect(screen.getByTestId("exam-toggle-joints")).toHaveTextContent("Right knee");
  });
});

describe("thyroid swelling on General", () => {
  it("is picked beside the lymph nodes and printed with its details", () => {
    show();
    tap("exam-toggle-general");
    tap("exam-expand-all-subsections-general");
    tap("general-finding-toggle-thyroid_swelling");
    fireEvent.click(
      within(screen.getByTestId("general-finding-card-thyroid_swelling")).getByText("Diffuse"),
    );
    expect(printed()).toBe("General: Thyroid swelling (Diffuse)");
  });
});

describe("saving and reopening", () => {
  it.each([
    "Rt ear: wax, TM dull, itching +. Lt ear: TM intact",
    "throat congested, tonsils enlarged grade 2, no exudate",
    "ENT normal, thyroid swelling, diffuse",
    "ulcer 3x2 cm left foot, floor: slough+, edge sloping, discharge+",
    "macules and patches over trunk, nails: pitting, no itching",
    "no rash",
    "skin normal",
    "rash over trunk, rest normal",
    "tinea corporis over groin",
    "Rt knee: swelling, warm, ROM painful 0-90. Lt knee: crepitus, no effusion",
    "LS spine: tender L4-5, flexion painful, SLR +ve rt",
    "both hands: MCP, PIP swollen and tender, calf tenderness lt",
    "knee NAD",
    "MSK NAD",
  ])("gives back the same card and the same print: %s", (text) => {
    const first = { ...createEmptyRxFormFields(), examFindings: applyExamText([], text).examFindings };
    const payload = buildRxPayload(first, { consultationType: "in_clinic" });
    const saved = JSON.parse(
      JSON.stringify({
        examination_json: payload.examinationJson,
        examination_findings: payload.examinationFindings,
      }),
    ) as PrescriptionWithRelations;
    const reopened = rxFormFieldsFromPrescription(saved);
    const again = buildRxPayload(reopened, { consultationType: "in_clinic" });
    expect(again.examinationJson).toEqual(payload.examinationJson);
    expect(again.examinationFindings).toBe(payload.examinationFindings);
    expect(again.examinationFindings).toMatch(/Skin, hair and nails: |Ear, nose and throat: |Joints and spine: /);
  });

  it("prints the extra cards after the five systems and before the notes", () => {
    const examFindings = applyExamText(
      [],
      "left breast lump, rt knee swelling, throat congested, rash over trunk, pallor+, rest normal",
    ).examFindings;
    const text = buildRxPayload(
      { ...createEmptyRxFormFields(), examFindings },
      { consultationType: "in_clinic" },
    ).examinationFindings!;
    const at = (word: string) => text.indexOf(word);
    expect(at("Pallor")).toBeLessThan(at("Rash"));
    expect(at("Rash")).toBeLessThan(at("Throat congested"));
    expect(at("Throat congested")).toBeLessThan(at("Right knee (Swelling)"));
    expect(at("Right knee (Swelling)")).toBeLessThan(at("left breast lump"));
  });
});
