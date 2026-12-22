/** Rows above the catalog: picking, clearing, and which row Enter takes. */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  ChartCatalogCombobox,
  type ChartCatalogExtraOption,
} from "@/components/ehr/chart/ChartCatalogCombobox";

const OPTIONS = [
  { value: "cbc", label: "CBC" },
  { value: "cbc_diff", label: "CBC with differential" },
  { value: "neutrophils", label: "Absolute neutrophil count" },
];

function setup(
  extraOptions: ChartCatalogExtraOption[],
  listed: readonly string[] = [],
) {
  const onCommit = vi.fn();
  const onSelectExtra = vi.fn();
  const onClearExtra = vi.fn();
  render(
    <ChartCatalogCombobox
      inputId="test-combo"
      ariaLabel="Test name"
      placeholder="Search"
      catalogOptions={OPTIONS.filter((o) => !listed.includes(o.value))}
      filterCatalog={(opts, q) =>
        opts.filter(
          (o) =>
            o.label.toLowerCase().includes(q.toLowerCase()) ||
            (o.value === "neutrophils" && q === "anc"),
        )
      }
      resolveCatalog={(q) =>
        q === "anc"
          ? "neutrophils"
          : OPTIONS.find((o) => o.label.toLowerCase() === q.toLowerCase())?.value
      }
      exactMatchOnEnter={listed.length > 0}
      onCommit={onCommit}
      extraOptions={extraOptions}
      onSelectExtra={onSelectExtra}
      onClearExtra={onClearExtra}
    />,
  );
  const input = screen.getByRole("combobox", { name: "Test name" });
  fireEvent.focus(input);
  return { input, onCommit, onSelectExtra, onClearExtra };
}

const TEMPLATE = { id: "t1", label: "CBC and fever", badge: "Template · 2 tests" };
const HABIT = { id: "h1", label: "CBC", catalogValue: "cbc", clearable: true };

describe("ChartCatalogCombobox extra options", () => {
  it("lists them first and does not repeat the same catalog row", () => {
    const { input } = setup([HABIT, TEMPLATE]);
    fireEvent.change(input, { target: { value: "cb" } });
    const rows = screen.getAllByRole("option").map((row) => row.textContent);
    expect(rows).toEqual([
      "CBC×",
      "CBC and feverTemplate · 2 tests",
      "CBC with differential",
      'Add "cb"',
    ]);
  });

  it("takes the first row on Enter", () => {
    const { input, onSelectExtra } = setup([TEMPLATE]);
    fireEvent.change(input, { target: { value: "cb" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelectExtra).toHaveBeenCalledWith("t1");
    expect(input).toHaveValue("");
  });

  it("takes the test typed in full instead of a template that starts with it", () => {
    const { input, onCommit, onSelectExtra } = setup([TEMPLATE]);
    fireEvent.change(input, { target: { value: "cbc" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelectExtra).not.toHaveBeenCalled();
    expect(onCommit).toHaveBeenCalledWith({ kind: "catalog", value: "cbc", label: "CBC" });
  });

  it("takes the doctor's own row over a test that only shares a short name", () => {
    const own = { id: "t2", label: "ANC Package", badge: "Template · 20 tests" };
    const { input, onSelectExtra, onCommit } = setup([own]);
    fireEvent.change(input, { target: { value: "anc" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelectExtra).toHaveBeenCalledWith("t2");
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("reports a test that is already listed instead of taking a similar one", () => {
    const { input, onSelectExtra, onCommit } = setup([TEMPLATE], ["cbc"]);
    fireEvent.change(input, { target: { value: "cbc" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelectExtra).not.toHaveBeenCalled();
    expect(onCommit).toHaveBeenCalledWith({ kind: "catalog", value: "cbc", label: "cbc" });
  });

  it("arrow keys move on from the pre-selected row", () => {
    const { input, onCommit } = setup([TEMPLATE]);
    fireEvent.change(input, { target: { value: "cbc" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onCommit).toHaveBeenCalledWith({
      kind: "catalog",
      value: "cbc_diff",
      label: "CBC with differential",
    });
  });

  it("clears without adding the test or closing the list", () => {
    const { input, onSelectExtra, onClearExtra } = setup([HABIT, TEMPLATE]);
    fireEvent.change(input, { target: { value: "cb" } });
    fireEvent.click(screen.getByRole("button", { name: "Clear CBC from suggestions" }));
    expect(onClearExtra).toHaveBeenCalledWith("h1");
    expect(onSelectExtra).not.toHaveBeenCalled();
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(input).toHaveValue("cb");
  });
});

describe("ChartCatalogCombobox with an empty box", () => {
  it("takes a row reached with the arrow keys", () => {
    const { input, onSelectExtra } = setup([TEMPLATE, { id: "t2", label: "Second" }]);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelectExtra).toHaveBeenCalledWith("t2");
  });

  it("does nothing on a plain Enter, also when the pointer rests on a row", () => {
    const { input, onCommit, onSelectExtra } = setup([TEMPLATE]);
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.mouseEnter(screen.getByRole("option", { name: /CBC and fever/ }));
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onCommit).not.toHaveBeenCalled();
    expect(onSelectExtra).not.toHaveBeenCalled();
  });
});

describe("ChartCatalogCombobox that only finds", () => {
  it("says when nothing fits, and Enter keeps the text", () => {
    const onCommit = vi.fn();
    render(
      <ChartCatalogCombobox
        inputId="find-combo"
        ariaLabel="Find"
        placeholder="Search"
        catalogOptions={[]}
        filterCatalog={() => []}
        resolveCatalog={() => undefined}
        noMatchText="Nothing here."
        onCommit={onCommit}
      />,
    );
    const input = screen.getByRole("combobox", { name: "Find" });
    fireEvent.change(input, { target: { value: "knee" } });
    expect(screen.getAllByRole("option").map((row) => row.textContent)).toEqual(["Nothing here."]);
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    expect(onCommit).not.toHaveBeenCalled();
    expect(input).toHaveValue("knee");
  });
});
