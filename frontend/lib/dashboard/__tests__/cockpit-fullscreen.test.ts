import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DASHBOARD_SHELL_ID,
  isCockpitDocumentFullscreen,
  requestCockpitDocumentFullscreen,
  toggleCockpitDocumentFullscreen,
} from "@/lib/dashboard/cockpit-fullscreen";

describe("cockpit document fullscreen", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is false when the shell is not the fullscreen element", () => {
    const el = document.createElement("div");
    el.id = DASHBOARD_SHELL_ID;
    document.body.appendChild(el);
    expect(isCockpitDocumentFullscreen()).toBe(false);
    el.remove();
  });

  it("does not request when another element already owns fullscreen", () => {
    const other = document.createElement("div");
    const shell = document.createElement("div");
    shell.id = DASHBOARD_SHELL_ID;
    const request = vi.fn();
    document.documentElement.requestFullscreen = request;
    document.body.append(other, shell);
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      get: () => other,
    });
    requestCockpitDocumentFullscreen();
    expect(request).not.toHaveBeenCalled();
    toggleCockpitDocumentFullscreen();
    expect(request).not.toHaveBeenCalled();
    shell.remove();
    other.remove();
    delete (document as { fullscreenElement?: Element }).fullscreenElement;
  });

  it("puts the whole document full screen, so menus and sheets in the body still show", () => {
    const shell = document.createElement("div");
    shell.id = DASHBOARD_SHELL_ID;
    document.body.append(shell);
    const request = vi.fn(() => Promise.resolve());
    const shellRequest = vi.fn();
    document.documentElement.requestFullscreen = request;
    shell.requestFullscreen = shellRequest;
    requestCockpitDocumentFullscreen();
    expect(request).toHaveBeenCalledTimes(1);
    expect(shellRequest).not.toHaveBeenCalled();

    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      get: () => document.documentElement,
    });
    expect(isCockpitDocumentFullscreen()).toBe(true);
    shell.remove();
    expect(isCockpitDocumentFullscreen()).toBe(false);
    delete (document as { fullscreenElement?: Element }).fullscreenElement;
  });
});
