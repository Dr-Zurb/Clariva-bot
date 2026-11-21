import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Header } from "@/components/layout/Header";
import { GlobalCommandPalette } from "@/components/layout/GlobalCommandPalette";
import { HALO_SENSE_NAME } from "@/lib/liora/name";

const { cmdkSelected, push } = vi.hoisted(() => ({
  cmdkSelected: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/image", () => ({
  default: () => null,
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode;
    href: string;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push, replace: vi.fn(), prefetch: vi.fn() }),
}));

vi.mock("@/components/dashboard/DashboardEventsBell", () => ({
  DashboardEventsBell: () => null,
}));

vi.mock("@/components/layout/PracticePill", () => ({
  PracticePill: () => null,
}));

vi.mock("@/components/layout/HeaderProfileMenu", () => ({
  HeaderProfileMenu: () => null,
}));

vi.mock("@/lib/search/patients", () => ({
  searchPatients: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/lib/telemetry/cmdk", () => ({
  cmdkOpened: vi.fn(),
  cmdkSearched: vi.fn(),
  cmdkSelected: (...args: unknown[]) => cmdkSelected(...args),
}));

describe("Halo Sense entry points", () => {
  beforeEach(() => {
    cmdkSelected.mockReset();
    push.mockReset();
    window.localStorage.clear();
  });

  it("hides the header button when she is not offered", () => {
    render(<Header />);
    expect(screen.queryByRole("button", { name: HALO_SENSE_NAME })).toBeNull();
  });

  it("opens from the header button", () => {
    const onOpen = vi.fn();
    render(<Header onOpenHaloSense={onOpen} />);
    fireEvent.click(screen.getByRole("button", { name: HALO_SENSE_NAME }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen.mock.calls[0]?.[0]).toBeInstanceOf(HTMLElement);
  });

  it("puts typed palette text in the ask, and the telemetry is only the source key", () => {
    const onAsk = vi.fn();
    render(
      <GlobalCommandPalette
        open
        onOpenChange={vi.fn()}
        token="test-token"
        onAskHaloSense={onAsk}
      />,
    );

    const typed = "where do I set my fee";
    fireEvent.change(screen.getByPlaceholderText(/search patients/i), {
      target: { value: typed },
    });
    fireEvent.click(screen.getByText(`Ask ${HALO_SENSE_NAME}`));

    expect(onAsk).toHaveBeenCalledWith(typed);
    expect(cmdkSelected).toHaveBeenCalledTimes(1);
    expect(cmdkSelected).toHaveBeenCalledWith("halo-sense");
    expect(JSON.stringify(cmdkSelected.mock.calls)).not.toContain(typed);
    expect(push).not.toHaveBeenCalled();
    expect(window.localStorage.getItem("clariva.search.recent") ?? "").not.toContain(
      typed,
    );
  });
});
