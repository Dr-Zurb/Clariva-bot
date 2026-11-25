/**
 * The next asks under a reply. Fixed in the browser. No model call builds them.
 * The owner reads this wording before the phase 9 gate.
 */

export const TITLE_FOLLOW_UPS = ["More like these", "In Hindi", "Shorter titles"] as const;

export const DRAFT_FOLLOW_UPS = ["Shorter", "In Hinglish", "Another version"] as const;

/** Coach text, links, refusals, and app help get none in this phase. */
export function followUpsFor(kind: string | undefined): readonly string[] {
  if (kind === "titles") return TITLE_FOLLOW_UPS;
  if (kind === "draft") return DRAFT_FOLLOW_UPS;
  return [];
}
