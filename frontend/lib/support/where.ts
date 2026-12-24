/** Where a help request or a crash came from. Never an address, an id or a name. */

import { resolveHaloSensePage } from "@/lib/liora/page-map";

export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || "local";

const DESK_SCREENS: Record<string, string> = {
  "/desk": "Front desk: Check-in",
  "/desk/today": "Front desk: Today",
  "/desk/account": "Front desk: Account",
};

/** The doctor's pages and the front desk. Not the patients' pages. */
export function isClinicScreen(pathname: string | null | undefined): boolean {
  return /^\/(dashboard|desk)(\/|$)/.test(pathname ?? "");
}

export function screenName(pathname: string | null | undefined): string {
  const path = pathname ?? "";
  if (path === "/desk" || path.startsWith("/desk/")) return DESK_SCREENS[path] ?? "Front desk";
  const page = resolveHaloSensePage(path);
  return page.known ? page.name : "Another screen";
}

const BROWSERS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, "Edge"],
  [/OPR\//, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Safari\//, "Safari"],
];
const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Mac OS X|Macintosh/, "Mac"],
  [/CrOS/, "Chromebook"],
  [/Linux/, "Linux"],
];

const nameIn = (list: [RegExp, string][], agent: string, other: string): string =>
  list.find(([pattern]) => pattern.test(agent))?.[1] ?? other;

/** Such as "Chrome on Windows, 1440 × 900". */
export function deviceName(
  agent = navigator.userAgent,
  size = { width: window.innerWidth, height: window.innerHeight },
): string {
  const browser = nameIn(BROWSERS, agent, "A browser");
  const system = nameIn(SYSTEMS, agent, "a computer");
  return `${browser} on ${system}, ${size.width} × ${size.height}`;
}
