import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { IdeaTitleAdd } from "../IdeaTitleAdd";

describe("Add quick ideas", () => {
  it("asks for a count and a topic, then generates", () => {
    const onGenerate = vi.fn();
    render(<IdeaTitleAdd busy={false} stackCount={0} onGenerate={onGenerate} onUndo={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Add quick ideas" }));
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    expect(screen.getByText("Topic")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Topic" }), {
      target: { value: "parents" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    expect(onGenerate).toHaveBeenCalledWith(2, "parents");
  });

  it("undoes the stack", () => {
    const onUndo = vi.fn();
    render(<IdeaTitleAdd busy={false} stackCount={2} onGenerate={vi.fn()} onUndo={onUndo} />);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onUndo).toHaveBeenCalledTimes(1);
  });
});
