/** Saving a template under a name already used asks first (TPL-D1). Dummy values only. */

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSaveRxTemplate } from "@/components/cockpit/rx/templates/useSaveRxTemplate";

const api = vi.hoisted(() => ({
  createRxTemplate: vi.fn(),
  listRxTemplates: vi.fn(),
  updateRxTemplate: vi.fn(),
}));
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  ...api,
}));

const PAYLOAD = { scope: "medicines" as const, medicines: [{ medicineName: "Dummycillin" }] };
const saved = vi.fn();

function SaveButton() {
  const { saveTemplate, sameNameDialog } = useSaveRxTemplate("test-token");
  return (
    <>
      <button
        type="button"
        onClick={() =>
          void saveTemplate({ payload: PAYLOAD, promptText: "Name?", nameSeed: "Seed" }).then(saved)
        }
      >
        Save
      </button>
      {sameNameDialog}
    </>
  );
}

async function click(target: HTMLElement) {
  await act(async () => fireEvent.click(target));
}

let prompt: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  prompt = vi.spyOn(window, "prompt").mockReturnValue(" viral  FEVER ");
  vi.spyOn(window, "alert").mockImplementation(() => {});
  api.listRxTemplates.mockResolvedValue({
    data: { templates: [{ id: "tpl-1", name: "Viral fever" }] },
  });
  api.createRxTemplate.mockResolvedValue({ data: { template: { id: "tpl-new" } } });
  api.updateRxTemplate.mockResolvedValue({ data: { template: { id: "tpl-1" } } });
});
afterEach(() => vi.restoreAllMocks());

describe("useSaveRxTemplate", () => {
  it("saves a new name straight away", async () => {
    prompt.mockReturnValue("Dengue");
    render(<SaveButton />);
    await click(screen.getByText("Save"));
    expect(api.createRxTemplate).toHaveBeenCalledWith("test-token", { name: "Dengue", ...PAYLOAD });
    expect(saved).toHaveBeenCalledWith({ id: "tpl-new" });
  });

  it("asks before changing one with the same name, ignoring case and spaces", async () => {
    render(<SaveButton />);
    await click(screen.getByText("Save"));
    expect(screen.getByTestId("template-same-name")).toHaveTextContent("You already have “Viral fever”");
    expect(api.createRxTemplate).not.toHaveBeenCalled();
    expect(api.updateRxTemplate).not.toHaveBeenCalled();

    await click(screen.getByTestId("template-same-name-update"));
    expect(api.updateRxTemplate).toHaveBeenCalledWith("test-token", "tpl-1", {
      medicines: PAYLOAD.medicines,
    });
    expect(api.createRxTemplate).not.toHaveBeenCalled();
    expect(saved).toHaveBeenCalledWith({ id: "tpl-1" });
  });

  it("asks for another name", async () => {
    render(<SaveButton />);
    await click(screen.getByText("Save"));
    prompt.mockReturnValue("Viral fever (2)");
    await click(screen.getByTestId("template-same-name-rename"));
    expect(prompt).toHaveBeenLastCalledWith("Name?", "Viral fever (2)");
    expect(api.createRxTemplate).toHaveBeenCalledWith("test-token", {
      name: "Viral fever (2)",
      ...PAYLOAD,
    });
  });

  it("changes nothing on Cancel", async () => {
    render(<SaveButton />);
    await click(screen.getByText("Save"));
    await click(screen.getByText("Cancel"));
    expect(api.createRxTemplate).not.toHaveBeenCalled();
    expect(api.updateRxTemplate).not.toHaveBeenCalled();
    expect(saved).toHaveBeenCalledWith(undefined);
  });
});
