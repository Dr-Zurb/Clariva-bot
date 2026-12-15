/** Which library guides the doctor prints, remembered on this computer for each guide. */

export const RX_PRINT_GUIDES_STORAGE_KEY = "rx/print-guides";
const MAX = 200;

function read(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const saved: unknown = JSON.parse(
      window.localStorage.getItem(RX_PRINT_GUIDES_STORAGE_KEY) ?? "[]",
    );
    return Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function readGuidesToPrint(): ReadonlySet<string> {
  return new Set(read());
}

export function writeGuideToPrint(handoutId: string, print: boolean): void {
  const others = read().filter((id) => id !== handoutId);
  try {
    window.localStorage.setItem(
      RX_PRINT_GUIDES_STORAGE_KEY,
      JSON.stringify((print ? [...others, handoutId] : others).slice(-MAX)),
    );
  } catch {
    /* private mode / quota */
  }
}
