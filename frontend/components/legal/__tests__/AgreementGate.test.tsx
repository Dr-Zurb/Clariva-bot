import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AgreementGate } from "../AgreementGate";

const fetchAgreementStatus = vi.fn();
const agreeToTerms = vi.fn();
const agreeLater = vi.fn();
let pathname = "/dashboard";
let liveFocus = false;

vi.mock("@/lib/api/agreements", () => ({
  fetchAgreementStatus: (...args: unknown[]) => fetchAgreementStatus(...args),
  agreeToTerms: (...args: unknown[]) => agreeToTerms(...args),
  agreeLater: (...args: unknown[]) => agreeLater(...args),
}));
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("@/components/layout/DashboardLiveFocusContext", () => ({
  useDashboardLiveFocus: () => ({ liveFocus }),
}));

const asked = { agreed: false, documents: [], laterUntil: null, canChooseLater: true };
const tooLate = { ...asked, laterUntil: "2027-01-07T06:00:00.000Z", canChooseLater: false };
const box = () => screen.queryByRole("alertdialog");
const button = (name: RegExp) => screen.getByRole("button", { name });

async function settle() {
  await act(async () => {
    await Promise.resolve();
  });
}

describe("AgreementGate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    pathname = "/dashboard";
    liveFocus = false;
    fetchAgreementStatus.mockResolvedValue(asked);
    agreeLater.mockResolvedValue(asked);
  });

  it("needs the tick, then saves and closes", async () => {
    agreeToTerms.mockResolvedValue({ ...asked, agreed: true });
    render(<AgreementGate token="tok" />);
    await screen.findByRole("alertdialog");
    expect(screen.getByRole("checkbox")).not.toBeChecked();

    fireEvent.click(button(/agree and continue/i));
    expect(screen.getByRole("alert")).toHaveTextContent(/tick the box/i);
    expect(agreeToTerms).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(button(/agree and continue/i));
    await waitFor(() => expect(box()).toBeNull());
    expect(agreeToTerms).toHaveBeenCalledWith("tok");
  });

  it("opens both documents in a new tab", async () => {
    render(<AgreementGate token="tok" />);
    await screen.findByRole("alertdialog");
    for (const [name, href] of [
      [/terms of service/i, "/terms"],
      [/privacy policy/i, "/privacy"],
    ] as const) {
      const link = screen.getByRole("link", { name });
      expect(link).toHaveAttribute("href", href);
      expect(link).toHaveAttribute("target", "_blank");
    }
  });

  it("Later closes it for the day", async () => {
    const first = render(<AgreementGate token="tok" />);
    await screen.findByRole("alertdialog");
    fireEvent.click(button(/^later$/i));
    await waitFor(() => expect(box()).toBeNull());
    expect(agreeLater).toHaveBeenCalledWith("tok");
    first.unmount();

    render(<AgreementGate token="tok" />);
    await settle();
    expect(box()).toBeNull();
  });

  it("has no Later after the 14 days", async () => {
    fetchAgreementStatus.mockResolvedValue(tooLate);
    render(<AgreementGate token="tok" />);
    await screen.findByRole("alertdialog");
    expect(screen.queryByRole("button", { name: /^later$/i })).toBeNull();
  });

  it("gives Later back when saving fails, so nobody is locked out", async () => {
    fetchAgreementStatus.mockResolvedValue(tooLate);
    agreeToTerms.mockRejectedValue(new Error("Failed to fetch"));
    render(<AgreementGate token="tok" />);
    await screen.findByRole("alertdialog");
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(button(/agree and continue/i));
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not save/i);
    fireEvent.click(button(/^later$/i));
    await waitFor(() => expect(box()).toBeNull());
  });

  it.each(["/dashboard/appointments/abc", "/dashboard/consult/abc"])(
    "stays away from a visit: %s",
    async (path) => {
      pathname = path;
      fetchAgreementStatus.mockResolvedValue(tooLate);
      render(<AgreementGate token="tok" />);
      await settle();
      expect(fetchAgreementStatus).toHaveBeenCalled();
      expect(box()).toBeNull();
    },
  );

  it("stays away during a live consult, when agreed, and when the server cannot answer", async () => {
    liveFocus = true;
    const live = render(<AgreementGate token="tok" />);
    await settle();
    expect(box()).toBeNull();
    live.unmount();

    liveFocus = false;
    fetchAgreementStatus.mockResolvedValue({ ...asked, agreed: true });
    const agreed = render(<AgreementGate token="tok" />);
    await settle();
    expect(box()).toBeNull();
    agreed.unmount();

    fetchAgreementStatus.mockRejectedValue(new Error("down"));
    render(<AgreementGate token="tok" />);
    await settle();
    expect(box()).toBeNull();
  });
});
