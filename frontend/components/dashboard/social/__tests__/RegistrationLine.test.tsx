/**
 * The registration line on a card. Made-up doctors only.
 */

import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RegistrationLine, useRegistrationLine } from "../RegistrationLine";
import { captionLimit, withRegistrationLine } from "../registration-line";
import { getRegistrationLine, type SocialCardFormat, type SocialRegistrationLine } from "../social-cards";

vi.mock("../social-cards", () => ({ getRegistrationLine: vi.fn() }));

const loadMock = vi.mocked(getRegistrationLine);
const line = "Dr Asha Verma, MBBS\nRegistered with Punjab Medical Council, Reg. No. 00000";
const ready: SocialRegistrationLine = { line, status: "ready" };

function Field({
  format = "post",
  caption = "",
  off = false,
  onChange = () => undefined,
}: {
  format?: SocialCardFormat;
  caption?: string;
  off?: boolean;
  onChange?: (off: boolean) => void;
}): JSX.Element {
  const load = useRegistrationLine("token", true);
  return (
    <RegistrationLine load={load} format={format} caption={caption} off={off} busy={false} onChange={onChange} />
  );
}

describe("the registration line on a card", () => {
  beforeEach(() => loadMock.mockReset());

  it("shows the line and can be taken off", async () => {
    loadMock.mockResolvedValue(ready);
    const onChange = vi.fn();
    render(<Field onChange={onChange} />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(await screen.findByText(/Reg\. No\. 00000/)).toHaveTextContent("Dr Asha Verma, MBBS");
    const button = screen.getByRole("button", { name: "Registration line" });
    expect(button).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(button);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("says why it matters once it is off", async () => {
    loadMock.mockResolvedValue(ready);
    render(<Field off />);
    expect(await screen.findByText(/Taken off this post/)).toBeInTheDocument();
    expect(screen.queryByText(/Reg\. No\./)).not.toBeInTheDocument();
  });

  it("asks a story to carry it on the picture", async () => {
    loadMock.mockResolvedValue(ready);
    render(<Field format="story" />);
    expect(await screen.findByText(/A story has no caption/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy registration line" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Registration line" })).not.toBeInTheDocument();
  });

  it("says how much to cut when a caption leaves no room", async () => {
    loadMock.mockResolvedValue(ready);
    render(<Field caption={"a".repeat(captionLimit("", line) + 3)} />);
    expect(await screen.findByText(/Remove 3 characters/)).toBeInTheDocument();
  });

  it("points to verification, and looks again on the way back", async () => {
    loadMock.mockResolvedValueOnce({ line: null, status: "not_verified" });
    render(<Field />);
    expect(await screen.findByRole("link", { name: "Get verified" })).toHaveAttribute(
      "href",
      "/dashboard/get-verified"
    );
    loadMock.mockResolvedValueOnce({ line: null, status: "in_review" });
    act(() => void window.dispatchEvent(new Event("focus")));
    expect(await screen.findByText(/We are checking yours/)).toBeInTheDocument();
  });

  it("points to Practice info for a missing qualification", async () => {
    loadMock.mockResolvedValue({ line, status: "no_qualification" });
    render(<Field />);
    expect(await screen.findByRole("link", { name: "Practice info" })).toBeInTheDocument();
  });

  it("can try again after a failure", async () => {
    loadMock.mockRejectedValueOnce(new Error("offline"));
    render(<Field />);
    loadMock.mockResolvedValue(ready);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.getByText(/Reg\. No\. 00000/)).toBeInTheDocument());
  });
});

describe("the caption with the line", () => {
  it("matches what the server posts", () => {
    expect(withRegistrationLine(" Drink water ", line)).toBe(`Drink water\n\n${line}`);
    expect(withRegistrationLine("", line)).toBe(line);
    expect(withRegistrationLine(`Drink water\n\n${line}`, line)).toBe(`Drink water\n\n${line}`);
    expect(withRegistrationLine("Drink water", null)).toBe("Drink water");
    const full = "a".repeat(captionLimit("", line));
    expect(withRegistrationLine(full, line)).toHaveLength(2200);
    expect(withRegistrationLine(`${full}a`, line)).toBe(`${full}a`);
  });
});
