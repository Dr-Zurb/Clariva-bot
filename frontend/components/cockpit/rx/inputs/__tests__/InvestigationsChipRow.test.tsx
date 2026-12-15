/**
 * Investigations list: a template lands as one open package, one patient's edits
 * never reach it, and custom packages are gone (INV-D12).
 */
import { useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  listRxTemplates: vi.fn(),
  recordRxTemplateUse: vi.fn(),
  createRxTemplate: vi.fn(),
  updateRxTemplate: vi.fn(),
  patchDoctorSettings: vi.fn(),
}));
const habitsApi = vi.hoisted(() => ({
  fetchDoctorInvestigationHabits: vi.fn(),
  clearDoctorInvestigationHabit: vi.fn(),
}));
vi.mock("@/lib/api", () => api);
vi.mock("@/lib/api/doctor-investigation-habits", () => habitsApi);
vi.mock("@/lib/api/investigation-parse", () => ({ resolveInvestigationWithAI: vi.fn() }));

import { InvestigationsChipRow } from "@/components/cockpit/rx/inputs/InvestigationsChipRow";

const ROUTINE_2 = {
  id: "tpl-2",
  name: "Routine test 2",
  scope: "investigations_orders",
  investigations: "CBC; LFT; ECG",
};

let token = 0;
let latest = "";

async function renderRow(initial = "", disabled = false) {
  latest = initial;
  // A new sign-in per test, so one test's suggestions never reach the next.
  const signIn = `token-${(token += 1)}`;
  function Host() {
    const [value, setValue] = useState(initial);
    latest = value;
    return (
      <InvestigationsChipRow
        value={value}
        onChange={setValue}
        token={signIn}
        disabled={disabled}
      />
    );
  }
  render(<Host />);
  await act(async () => undefined);
}

function type(text: string) {
  const input = screen.getByTestId("investigations-combobox");
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: text } });
  return input;
}

beforeEach(() => {
  vi.clearAllMocks();
  api.listRxTemplates.mockResolvedValue({ data: { templates: [ROUTINE_2] } });
  api.recordRxTemplateUse.mockResolvedValue({ data: { template: ROUTINE_2 } });
  habitsApi.clearDoctorInvestigationHabit.mockResolvedValue(undefined);
  habitsApi.fetchDoctorInvestigationHabits.mockResolvedValue([
    { key: "panel:urine_routine", kind: "panel", label: "Urine routine", useCount: 9, lastUsedAt: "2026-12-01T00:00:00Z" },
  ]);
});

describe("InvestigationsChipRow", () => {
  it("adds a template as one open package and keeps what is listed", async () => {
    await renderRow("KFT / RFT; CBC");
    const input = type("rout");
    fireEvent.keyDown(input, { key: "Enter" });

    expect(latest).toBe("KFT / RFT; CBC; Routine test 2: LFT, ECG");
    expect(screen.getByTestId("investigations-notice")).toHaveTextContent(
      "Added 2 tests from “Routine test 2” · 1 already listed",
    );
    expect(
      screen.getByRole("button", { name: "LFT in Routine test 2" }),
    ).toBeVisible();
  });

  it("never writes to the template when one patient's list is edited", async () => {
    await renderRow();
    fireEvent.keyDown(type("rout"), { key: "Enter" });
    fireEvent.click(
      screen.getByRole("button", { name: "LFT in Routine test 2" }),
    );
    fireEvent.keyDown(type("lipid profile"), { key: "Enter" });
    expect(latest).toBe("Routine test 2: CBC, ECG; Lipid profile");

    expect(api.updateRxTemplate).not.toHaveBeenCalled();
    expect(api.createRxTemplate).not.toHaveBeenCalled();
    expect(api.patchDoctorSettings).not.toHaveBeenCalled();

    // The next patient still gets all three.
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Routine test 2" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove Lipid profile" }));
    expect(latest).toBe("");
    fireEvent.keyDown(type("rout"), { key: "Enter" });
    expect(latest).toBe("Routine test 2: CBC, LFT, ECG");
  });

  it("marks the most frequent test and clears it with ×", async () => {
    await renderRow();
    type("urine");
    expect(screen.getByText("Most frequent")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Clear Urine routine from suggestions" }),
    );
    await waitFor(() => {
      expect(screen.queryByText("Most frequent")).not.toBeInTheDocument();
    });
    expect(habitsApi.clearDoctorInvestigationHabit).toHaveBeenCalledWith(
      expect.any(String),
      "panel:urine_routine",
    );
    // Still available as an ordinary test.
    expect(screen.getByRole("option", { name: "Urine routine" })).toBeInTheDocument();
    expect(latest).toBe("");
  });

  it("says so when a suggestion could not be cleared", async () => {
    habitsApi.clearDoctorInvestigationHabit.mockRejectedValue(new Error("offline"));
    await renderRow();
    type("urine");
    fireEvent.click(
      screen.getByRole("button", { name: "Clear Urine routine from suggestions" }),
    );
    expect(await screen.findByTestId("investigations-notice")).toHaveTextContent(
      "Could not clear “Urine routine”. Try again.",
    );
    expect(screen.getByText("Most frequent")).toBeInTheDocument();
  });

  it("removes the whole set at once and leaves the other tests", async () => {
    await renderRow("KFT / RFT; Routine test 2: CBC, LFT; ECG");
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Routine test 2" }),
    );
    expect(latest).toBe("KFT / RFT; ECG");
  });

  it("drops the name with the last test, so it never prints alone", async () => {
    await renderRow("Routine test 2: CBC, LFT; ECG");
    fireEvent.click(screen.getByRole("button", { name: "CBC in Routine test 2" }));
    fireEvent.click(screen.getByRole("button", { name: "LFT in Routine test 2" }));
    expect(latest).toBe("ECG");
  });

  it("hides and shows the tests in a set", async () => {
    await renderRow("Routine test 2: CBC, LFT");
    const tests = screen.getByRole("list", { name: "Tests in Routine test 2" });
    fireEvent.click(screen.getByRole("button", { name: "Collapse Routine test 2 members" }));
    expect(tests).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Expand Routine test 2 members" }));
    expect(screen.getByRole("list", { name: "Tests in Routine test 2" })).toBeVisible();
  });

  it("opens a panel inside the package and changes only its tests", async () => {
    await renderRow("Pack: KFT / RFT, CBC (Haemoglobin, ESR); ECG");
    // Its picks show before it is opened.
    expect(screen.getByRole("button", { name: "CBC in Pack" })).toHaveTextContent(
      "CBC · Haemoglobin, ESR",
    );
    fireEvent.click(screen.getByRole("button", { name: "Expand CBC in Pack" }));
    fireEvent.click(screen.getByRole("button", { name: "ESR (custom)" }));
    expect(latest).toBe("Pack: KFT / RFT, CBC (Haemoglobin); ECG");

    const add = screen.getByRole("combobox", { name: "Add test to CBC" });
    fireEvent.change(add, { target: { value: "tsh" } });
    fireEvent.keyDown(add, { key: "Enter" });
    expect(latest).toBe("Pack: KFT / RFT, CBC (Haemoglobin, TSH); ECG");

    fireEvent.click(screen.getByRole("button", { name: "CBC in Pack" }));
    expect(latest).toBe("Pack: KFT / RFT; ECG");
  });

  it("adds a test to the package from its own box, once", async () => {
    await renderRow("Pack: KFT / RFT, CBC; ECG");
    const add = screen.getByRole("combobox", { name: "Add a test to Pack" });
    const enter = (text: string) => {
      fireEvent.change(add, { target: { value: text } });
      fireEvent.keyDown(add, { key: "Enter" });
    };
    enter("tsh");
    enter("My own test");
    expect(latest).toBe("Pack: KFT / RFT, CBC, TSH, My own test; ECG");
    enter("cbc");
    expect(latest).toBe("Pack: KFT / RFT, CBC, TSH, My own test; ECG");
    expect(screen.getByTestId("investigations-notice")).toHaveTextContent(
      "CBC is already in “Pack”",
    );
  });

  it("does not list a test twice when a set already has it", async () => {
    await renderRow("Routine test 2: CBC, LFT");
    fireEvent.keyDown(type("cbc"), { key: "Enter" });
    expect(latest).toBe("Routine test 2: CBC, LFT");
    expect(screen.getByTestId("investigations-notice")).toHaveTextContent(
      "CBC is already in “Routine test 2”",
    );
  });

  it("keeps a trimmed panel as it is when its name is typed again", async () => {
    await renderRow("LFT: SGOT (AST); ECG");
    fireEvent.keyDown(type("lft"), { key: "Enter" });
    expect(latest).toBe("LFT: SGOT (AST); ECG");
    expect(screen.getByTestId("investigations-notice")).toHaveTextContent(
      "LFT is already listed",
    );
  });

  it("shows a sent prescription's set with nothing to remove", async () => {
    await renderRow("Routine test 2: CBC, LFT", true);
    expect(screen.getByText("Routine test 2")).toBeInTheDocument();
    expect(screen.getByText("LFT")).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Remove/ })).not.toBeInTheDocument();
  });

  it("still searches the catalog when both lists fail to load", async () => {
    api.listRxTemplates.mockRejectedValue(new Error("offline"));
    habitsApi.fetchDoctorInvestigationHabits.mockRejectedValue(new Error("offline"));
    await renderRow();
    fireEvent.keyDown(type("lipid profile"), { key: "Enter" });
    expect(latest).toBe("Lipid profile");
  });

  it("has no custom package controls", async () => {
    await renderRow("My own test");
    expect(screen.queryByText(/my order/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /manage/i })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Expand My own test members" }),
    ).not.toBeInTheDocument();
  });
});
