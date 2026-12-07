/**
 * prescribe-pad pad-13: the suggestion list closes when focus moves to
 * another control, so it never covers the fields below it. Picking a row
 * with the mouse still works.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ChartCatalogCombobox } from "@/components/ehr/chart/ChartCatalogCombobox";

const OPTIONS = [
  { value: "cbc", label: "CBC" },
  { value: "lft", label: "LFT" },
];

function setup() {
  const onCommit = vi.fn();
  render(
    <div>
      <ChartCatalogCombobox
        inputId="test-combo"
        ariaLabel="Test name"
        placeholder="Search"
        catalogOptions={OPTIONS}
        filterCatalog={(opts, q) =>
          opts.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()))
        }
        resolveCatalog={() => undefined}
        onCommit={onCommit}
      />
      <button type="button">Next field</button>
    </div>,
  );
  return { onCommit, input: screen.getByRole("combobox", { name: "Test name" }) };
}

describe("ChartCatalogCombobox focus leaving", () => {
  it("closes the list when focus moves to another control, and keeps the typed text", () => {
    const { input } = setup();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "c" } });
    expect(screen.getByRole("listbox")).toBeInTheDocument();

    const next = screen.getByRole("button", { name: "Next field" });
    fireEvent.blur(input, { relatedTarget: next });

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(input).toHaveValue("c");
    expect(input).toHaveAttribute("aria-expanded", "false");
  });

  it("opens the list again when focus comes back", () => {
    const { input } = setup();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "c" } });
    fireEvent.blur(input, {
      relatedTarget: screen.getByRole("button", { name: "Next field" }),
    });
    fireEvent.focus(input);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });

  it("still lets a row be picked with the mouse", () => {
    const { input, onCommit } = setup();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "c" } });
    const row = screen.getByRole("option", { name: "CBC" });
    fireEvent.mouseDown(row);
    // A non-focusable row gives no related target.
    fireEvent.blur(input, { relatedTarget: null });
    fireEvent.click(row);
    expect(onCommit).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "catalog", value: "cbc" }),
    );
  });
});
