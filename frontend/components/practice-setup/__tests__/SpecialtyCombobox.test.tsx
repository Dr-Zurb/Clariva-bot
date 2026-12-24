import React, { useState } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SpecialtyCombobox } from "../SpecialtyCombobox";

function Field() {
  const [value, setValue] = useState("");
  return (
    <>
      <label htmlFor="s">Specialty</label>
      <SpecialtyCombobox id="s" value={value} onChange={setValue} stacked />
      <output>{value}</output>
      <button type="button">Elsewhere</button>
    </>
  );
}

const field = () => screen.getByRole("combobox");
const saved = () => screen.getByRole("status").textContent;

describe("SpecialtyCombobox", () => {
  beforeEach(() => {
    render(<Field />);
    fireEvent.focus(field());
  });

  it("keeps the first match on Tab, and closes the list", () => {
    fireEvent.change(field(), { target: { value: "dermatology" } });
    const first = screen.getAllByRole("option")[0].textContent;
    fireEvent.keyDown(field(), { key: "Tab" });
    expect(saved()).toBe(first);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("picks nothing on Tab when nothing was typed", () => {
    fireEvent.keyDown(field(), { key: "Tab" });
    expect(saved()).toBe("");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("keeps a specialty typed in full when the doctor clicks elsewhere", () => {
    fireEvent.change(field(), { target: { value: "dermatology" } });
    fireEvent.mouseDown(screen.getByRole("button", { name: "Elsewhere" }));
    expect(saved()).toBe("Dermatology");
  });

  it("takes a specialty that is not in the list", () => {
    fireEvent.click(screen.getByRole("option", { name: "Other / not listed" }));
    fireEvent.change(screen.getByLabelText("Custom specialty"), {
      target: { value: "Tropical care" },
    });
    expect(saved()).toBe("Tropical care");
  });
});
