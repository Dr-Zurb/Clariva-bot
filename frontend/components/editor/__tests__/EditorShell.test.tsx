import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { EditorShell } from "@/components/editor/EditorShell";

vi.mock("next/navigation", () => ({
  usePathname: () => "/editor",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/hooks/useLogout", () => ({
  useLogout: () => vi.fn(),
}));

describe("EditorShell", () => {
  it("uses the product header and one nav item", () => {
    render(
      <EditorShell profileName="Cut editor">
        <p>Page</p>
      </EditorShell>
    );
    expect(screen.getByRole("link", { name: "Halo Aid editor home" }).getAttribute("href")).toBe(
      "/editor"
    );
    expect(screen.getByText("Editor")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Content" }).getAttribute("href")).toBe(
      "/editor"
    );
    expect(screen.getByRole("button", { name: "Open profile menu" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Today" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Start consult" })).toBeNull();
    expect(screen.getByText("Page")).toBeTruthy();
  });
});
