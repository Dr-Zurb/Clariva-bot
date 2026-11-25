/** Open or closed on this browser. The typed text is never stored. */
export const HALO_SENSE_OPEN_KEY = "clariva.halo-sense.open";

export function readHaloSenseOpen(): boolean {
  if (typeof localStorage === "undefined") return false;
  try {
    return localStorage.getItem(HALO_SENSE_OPEN_KEY) === "true";
  } catch {
    return false;
  }
}

export function writeHaloSenseOpen(open: boolean): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(HALO_SENSE_OPEN_KEY, open ? "true" : "false");
  } catch {
    // Private browsing can refuse the write. The panel still works.
  }
}

/** Wider panel on a laptop. The value is only "wide" or "usual". Never chat text. */
export const HALO_SENSE_WIDTH_KEY = "clariva.halo-sense.width";

export function readHaloSenseWide(): boolean {
  if (typeof localStorage === "undefined") return false;
  try {
    return localStorage.getItem(HALO_SENSE_WIDTH_KEY) === "wide";
  } catch {
    return false;
  }
}

export function writeHaloSenseWide(wide: boolean): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(HALO_SENSE_WIDTH_KEY, wide ? "wide" : "usual");
  } catch {
    // Private browsing can refuse the write. The panel still opens.
  }
}
