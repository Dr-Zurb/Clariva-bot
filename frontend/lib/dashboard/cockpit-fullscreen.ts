/**
 * Cockpit document-fullscreen. Targets the document, not `#dashboard-shell`:
 * menus, side sheets and dialogs are portaled to the body, and a full-screen
 * shell hid them (found 13 Dec 2026). The shell only marks a dashboard page.
 * VideoRoom owns a different element (the stage) — do not steal that element.
 */

export const DASHBOARD_SHELL_ID = "dashboard-shell";

export function isCockpitDocumentFullscreen(): boolean {
  if (typeof document === "undefined") return false;
  const shell = document.getElementById(DASHBOARD_SHELL_ID);
  return Boolean(shell && document.fullscreenElement === document.documentElement);
}

export function requestCockpitDocumentFullscreen(): void {
  if (typeof document === "undefined") return;
  if (document.fullscreenElement) return;
  if (!document.getElementById(DASHBOARD_SHELL_ID)) return;
  const el = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };
  const req =
    el.requestFullscreen?.bind(el) ?? el.webkitRequestFullscreen?.bind(el);
  if (!req) return;
  try {
    void Promise.resolve(req({ navigationUI: "hide" })).catch(() => {
      void Promise.resolve(req()).catch(() => undefined);
    });
  } catch {
    try {
      void Promise.resolve(req()).catch(() => undefined);
    } catch {
      // Safari can throw when the user-gesture is gone.
    }
  }
}

export function exitCockpitDocumentFullscreen(): void {
  if (typeof document === "undefined") return;
  if (!isCockpitDocumentFullscreen()) return;
  const doc = document as Document & {
    webkitExitFullscreen?: () => Promise<void> | void;
  };
  const exit =
    doc.exitFullscreen?.bind(doc) ?? doc.webkitExitFullscreen?.bind(doc);
  if (!exit) return;
  try {
    void Promise.resolve(exit()).catch(() => undefined);
  } catch {
    // ignore
  }
}

export function toggleCockpitDocumentFullscreen(): void {
  if (isCockpitDocumentFullscreen()) {
    exitCockpitDocumentFullscreen();
    return;
  }
  requestCockpitDocumentFullscreen();
}
