/**
 * Shared Halo Sense chat pieces (cai-58).
 */

import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import {
  HaloSenseChipRow,
  HaloSenseDoctorBubble,
  HaloSenseMessageBox,
  HaloSenseReplyColumn,
  HaloSenseThinking,
} from "@/components/liora/chat-pieces";

function BoxHarness({ onSend, disabled = false, reason = "" }: { onSend: () => void; disabled?: boolean; reason?: string }) {
  const [value, setValue] = useState("Fever");
  return (
    <HaloSenseMessageBox
      id="box"
      label="Message Halo Sense"
      value={value}
      placeholder="Ask Halo Sense"
      disabled={disabled}
      disabledReason={reason}
      onChange={setValue}
      onSend={onSend}
    />
  );
}

describe("shared chat pieces", () => {
  it("announces thinking and keeps the dots still unless motion is allowed", () => {
    render(<HaloSenseThinking />);
    expect(screen.getByRole("status", { name: "Halo Sense is thinking" })).toBeInTheDocument();
    const dots = screen.getByRole("status").querySelectorAll("span");
    expect(dots).toHaveLength(3);
    for (const dot of dots) expect(dot.className).toContain("motion-safe:animate-bounce");
  });

  it("names the doctor and Halo Sense for a screen reader", () => {
    render(
      <div>
        <HaloSenseDoctorBubble>
          <p>hey</p>
        </HaloSenseDoctorBubble>
        <HaloSenseReplyColumn mark>
          <p>Hi.</p>
        </HaloSenseReplyColumn>
      </div>,
    );
    expect(screen.getByText("You")).toBeInTheDocument();
    expect(screen.getByText("Halo Sense")).toBeInTheDocument();
    expect(screen.getByText("Hi.")).toBeInTheDocument();
  });

  it("sends on Enter and keeps Shift+Enter in the box", () => {
    const onSend = vi.fn();
    render(<BoxHarness onSend={onSend} />);
    const box = screen.getByRole("textbox", { name: "Message Halo Sense" });
    fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it("shows a disabled reason in the box", () => {
    render(<BoxHarness onSend={vi.fn()} disabled reason="Clinical AI is off." />);
    const box = screen.getByRole("textbox", { name: "Message Halo Sense" });
    expect(box).toBeDisabled();
    expect(box).toHaveAttribute("placeholder", "Clinical AI is off.");
    expect(screen.getByText("Clinical AI is off.")).toBeInTheDocument();
  });

  it("calls the chip the caller passed and does not send on its own", () => {
    const onSelect = vi.fn();
    render(
      <HaloSenseChipRow
        chips={[{ id: "same", label: "Same as last time" }]}
        onSelect={onSelect}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Same as last time" }));
    expect(onSelect).toHaveBeenCalledWith("same");
  });
});
