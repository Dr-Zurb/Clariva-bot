import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import { HeaderProfileMenu } from "../HeaderProfileMenu";
import { THEME_KEY } from "@/lib/theme";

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

vi.mock("@/hooks/useLogout", () => ({
  useLogout: () => vi.fn(),
}));

function openMenu() {
  const button = screen.getByRole("button", { name: "Open profile menu" });
  fireEvent.pointerDown(button, { button: 0, pointerType: "mouse" });
  fireEvent.click(button);
}

describe("profile theme", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    if (!HTMLElement.prototype.hasPointerCapture) {
      HTMLElement.prototype.hasPointerCapture = () => false;
    }
  });

  it("switches light and dim and keeps the choice", () => {
    render(<HeaderProfileMenu />);
    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Theme: light" }));

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");

    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Theme: dim" }));

    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
  });
});
