/**
 * Social nav dot — soc-71.
 * A dot when any card has unread lines. No count, and no words from a line.
 */

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Sidebar } from "../Sidebar";

const loadSocialBoard = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/dashboard/social/social-board-cache", () => ({
  warmSocial: vi.fn(),
  loadSocialBoard: (...args: unknown[]) => loadSocialBoard(...args),
}));

describe("Sidebar social dot", () => {
  beforeEach(() => {
    loadSocialBoard.mockReset();
  });

  it("shows a dot when a card has unread lines", async () => {
    loadSocialBoard.mockResolvedValue([{ id: "1", unread: 2 }]);
    render(<Sidebar token="token" />);
    const social = screen.getByRole("link", { name: "Social" });
    await waitFor(() => {
      expect(social.querySelector("[data-social-unread]")).toBeTruthy();
    });
    expect(social).not.toHaveTextContent("2");
  });

  it("stays plain when every card is read, then dots after a focus refresh", async () => {
    loadSocialBoard
      .mockResolvedValueOnce([{ id: "1", unread: 0 }])
      .mockResolvedValue([{ id: "1", unread: 1 }]);
    render(<Sidebar token="token" />);
    const social = screen.getByRole("link", { name: "Social" });
    await waitFor(() => expect(loadSocialBoard).toHaveBeenCalled());
    expect(social.querySelector("[data-social-unread]")).toBeNull();
    fireEvent(window, new Event("focus"));
    await waitFor(() => {
      expect(social.querySelector("[data-social-unread]")).toBeTruthy();
    });
  });

  it("shows a lock and no dot on a plan without Social, and still opens", () => {
    loadSocialBoard.mockResolvedValue([{ id: "1", unread: 2 }]);
    render(<Sidebar token="token" socialLocked />);
    const social = screen.getByRole("link", { name: /social\s*, locked/i });
    expect(social).toHaveAttribute("href", "/dashboard/social");
    expect(social.querySelector("[data-social-unread]")).toBeNull();
    expect(loadSocialBoard).not.toHaveBeenCalled();
  });
});
