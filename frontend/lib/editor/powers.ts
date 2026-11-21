export const EDITOR_POWERS = ["write", "cut", "schedule"] as const;
export type EditorPower = (typeof EDITOR_POWERS)[number];

export const EDITOR_POWER_LABELS: Record<EditorPower, string> = {
  write: "Write",
  cut: "Cut",
  schedule: "Schedule",
};

export const EDITOR_POWER_HELP: Record<EditorPower, string> = {
  write: "The script on the card.",
  cut: "The video, the shelf, the thread, and the next cut.",
  schedule: "The caption on the phone, and a time. The time does not send.",
};

/** An empty list is a login from before the checks. It still cuts. */
export function editorPowersFromStored(input?: readonly string[] | null): EditorPower[] {
  const held = new Set<EditorPower>();
  for (const raw of input ?? []) {
    if ((EDITOR_POWERS as readonly string[]).includes(raw)) held.add(raw as EditorPower);
  }
  if (held.size === 0) return ["cut"];
  return EDITOR_POWERS.filter((power) => held.has(power));
}
