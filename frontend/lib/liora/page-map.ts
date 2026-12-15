/**
 * Every dashboard page Halo Sense knows. A path missing from this list
 * counts as one patient, so a new page has to be added on purpose.
 */

export type HaloSensePageKind =
  | "app"
  | "content"
  | "counts"
  | "patient-list"
  | "one-patient";

export interface HaloSensePage {
  /** App route. A dynamic segment is `:param`. */
  pattern: string;
  /** Plain name the doctor would use. */
  name: string;
  kind: HaloSensePageKind;
}

export const HALO_SENSE_PAGES: readonly HaloSensePage[] = [
  { pattern: "/dashboard", name: "Today", kind: "patient-list" },
  { pattern: "/dashboard/getting-started", name: "Getting started", kind: "app" },
  { pattern: "/dashboard/get-verified", name: "Get verified", kind: "app" },
  {
    pattern: "/dashboard/recording-attestation",
    name: "Recording attestation",
    kind: "app",
  },
  { pattern: "/dashboard/settings", name: "Settings", kind: "app" },
  { pattern: "/dashboard/settings/account", name: "Account", kind: "app" },
  {
    pattern: "/dashboard/settings/practice-setup",
    name: "Practice setup",
    kind: "app",
  },
  {
    pattern: "/dashboard/settings/practice-setup/practice-info",
    name: "Practice setup → Practice info",
    kind: "app",
  },
  {
    pattern: "/dashboard/settings/practice-setup/branding",
    name: "Practice setup → Letterhead and branding",
    kind: "app",
  },
  {
    pattern: "/dashboard/settings/practice-setup/handouts",
    name: "Practice setup → My handouts",
    kind: "app",
  },
  {
    pattern: "/dashboard/settings/practice-setup/services-catalog",
    name: "Practice setup → Pricing",
    kind: "app",
  },
  {
    pattern: "/dashboard/settings/practice-setup/booking-rules",
    name: "Practice setup → Booking rules",
    kind: "app",
  },
  {
    pattern: "/dashboard/settings/practice-setup/opd-mode",
    name: "Practice setup → OPD mode",
    kind: "app",
  },
  {
    pattern: "/dashboard/settings/practice-setup/patient-flow",
    name: "Practice setup → Patient flow",
    kind: "app",
  },
  {
    pattern: "/dashboard/settings/practice-setup/bot-messages",
    name: "Practice setup → Appointment notes",
    kind: "app",
  },
  {
    pattern: "/dashboard/settings/practice-setup/availability",
    name: "Practice setup → Availability",
    kind: "app",
  },
  { pattern: "/dashboard/settings/front-desk", name: "Staff", kind: "app" },
  { pattern: "/dashboard/settings/integrations", name: "Integrations", kind: "app" },
  { pattern: "/dashboard/settings/billing", name: "Billing", kind: "app" },
  { pattern: "/dashboard/settings/payments", name: "Payments", kind: "app" },
  { pattern: "/dashboard/social", name: "Social board", kind: "content" },
  { pattern: "/dashboard/social/idea", name: "Idea", kind: "content" },
  { pattern: "/dashboard/social/making", name: "Making card", kind: "content" },
  { pattern: "/dashboard/insights", name: "Insights", kind: "counts" },
  { pattern: "/dashboard/opd-today", name: "OPD", kind: "patient-list" },
  { pattern: "/dashboard/appointments", name: "Appointments", kind: "patient-list" },
  { pattern: "/dashboard/patients-v2", name: "Patients", kind: "patient-list" },
  {
    pattern: "/dashboard/booking-review",
    name: "Booking review",
    kind: "patient-list",
  },
  { pattern: "/dashboard/alerts", name: "Alerts", kind: "patient-list" },
  {
    pattern: "/dashboard/appointments/:id/chat-history",
    name: "Visit chat",
    kind: "one-patient",
  },
  { pattern: "/dashboard/appointments/:id", name: "Visit", kind: "one-patient" },
  {
    pattern: "/dashboard/patients-v2/:id",
    name: "Patient",
    kind: "one-patient",
  },
  {
    pattern: "/dashboard/consult/:sessionId",
    name: "Consult",
    kind: "one-patient",
  },
  { pattern: "/dashboard/inbox", name: "Inbox", kind: "one-patient" },
];

const UNKNOWN_PAGE = {
  name: "This page",
  kind: "one-patient" as const,
  known: false as const,
};

function specificity(pattern: string): number {
  const staticSegments = pattern
    .split("/")
    .filter((segment) => segment.length > 0 && !segment.startsWith(":")).length;
  return staticSegments * 100 + pattern.length;
}

function matches(pattern: string, pathname: string): boolean {
  const source = pattern
    .split("/")
    .map((segment) =>
      segment.startsWith(":")
        ? "[^/]+"
        : segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    )
    .join("/");
  return new RegExp(`^${source}$`).test(pathname);
}

const PAGES_BY_SPECIFICITY = [...HALO_SENSE_PAGES].sort(
  (a, b) => specificity(b.pattern) - specificity(a.pattern),
);

export function resolveHaloSensePage(pathname: string | null | undefined): {
  name: string;
  kind: HaloSensePageKind;
  known: boolean;
  /** Server page key. A known page sends its pattern. An unknown path is refused. */
  pageKey: string;
} {
  const path = pathname ?? "";
  const page = PAGES_BY_SPECIFICITY.find((entry) => matches(entry.pattern, path));
  if (!page) return { ...UNKNOWN_PAGE, pageKey: path || "unknown" };
  return { name: page.name, kind: page.kind, known: true, pageKey: page.pattern };
}

/** She is offered only on pages that are not one patient, and only when the switch is on. */
export function isHaloSenseOffered(pathname: string | null | undefined): boolean {
  if (resolveHaloSensePage(pathname).kind === "one-patient") return false;
  return true;
}
