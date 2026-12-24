import type { DeskBug, DeskRequest, SupportUrgency } from "@/types/support";
import { whenText } from "@/components/help/help-words";

export type DeskTab = "urgent" | "messages" | "bugs" | "ideas" | "done";

/** Lower is sooner. */
const FIRST: Record<SupportUrgency, number> = {
  other_clinic: 0,
  wrong_record: 0,
  stuck: 1,
  normal: 2,
};

/** The one list an open request belongs in. */
export function tabFor(request: Pick<DeskRequest, "kind" | "urgency">): Exclude<DeskTab, "done"> {
  if (request.urgency !== "normal") return "urgent";
  if (request.kind === "problem") return "bugs";
  return request.kind === "idea" ? "ideas" : "messages";
}

/** Worst first, then the one that has waited longest. */
export function inOrder(requests: DeskRequest[]): DeskRequest[] {
  return [...requests].sort(
    (a, b) => FIRST[a.urgency] - FIRST[b.urgency] || a.askedAt.localeCompare(b.askedAt),
  );
}

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

export function seenText(bug: DeskBug): string {
  const parts = [
    bug.clinics > 0 ? `Reported by ${plural(bug.clinics, "clinic", "clinics")}` : null,
    bug.times > 0 ? `the app saw it ${plural(bug.times, "time", "times")}` : null,
  ].filter((part): part is string => part !== null);
  const text = parts.join(", ") || "Not reported yet";
  return text[0]!.toUpperCase() + text.slice(1);
}

/**
 * What to paste to whoever fixes it. Only what the team wrote and where it happened.
 * A clinic's own words are left out, because they can hold a patient's details.
 */
export function fixingText(bug: DeskBug): string {
  const places = bug.seenOn.map(
    ({ screen, device, version }) => `- ${screen}, ${device}, version ${version}`,
  );
  return [
    `Bug: ${bug.title}`,
    bug.details ? `What goes wrong: ${bug.details}` : null,
    seenText(bug),
    bug.screen ? `Screen: ${bug.screen}` : null,
    bug.errorKind ? `Error: ${bug.errorKind}` : null,
    bug.place ? `Place in the code: ${bug.place}` : null,
    bug.version ? `Version: ${bug.version}` : null,
    bug.lastSeenAt ? `Last seen: ${whenText(bug.lastSeenAt)}` : null,
    places.length ? `Seen on:\n${places.join("\n")}` : null,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}
