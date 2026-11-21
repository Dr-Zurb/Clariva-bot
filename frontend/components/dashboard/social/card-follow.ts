import type { SocialCardWords } from "./social-cards";

const WORD_KEYS = ["hook", "script", "caption", "line"] as const;
export type WordKey = (typeof WORD_KEYS)[number] | "note";

const WORD_LABEL: Record<WordKey, string> = {
  hook: "hook",
  script: "script",
  caption: "caption",
  line: "line",
  note: "note",
};

export type HeldWord = { key: WordKey; label: string; value: string };

type WordSlice = {
  hook?: string;
  script?: string;
  caption?: string;
  line?: string;
  note?: string;
};

function text(value: string | undefined): string {
  return value ?? "";
}

/** A time in the box belongs to the file that is playing. */
export function cutFollow(hasTimes: boolean): "apply" | "wait" {
  return hasTimes ? "wait" : "apply";
}

export function wordKeyFromFocus(label: string | null, insideNote: boolean): WordKey | null {
  if (insideNote) return "note";
  if (label === "Hook") return "hook";
  if (label === "Script") return "script";
  if (label === "Caption") return "caption";
  if (label === "Line") return "line";
  return null;
}

export function focusedWord(): WordKey | null {
  if (typeof document === "undefined") return null;
  const node = document.activeElement;
  if (!node || !(node instanceof HTMLElement)) return null;
  return wordKeyFromFocus(node.getAttribute("aria-label"), Boolean(node.closest("[aria-label='Thought note']")));
}

/**
 * Copy changed script fields. The field someone is typing in stays,
 * and comes back as a held value they can load.
 */
export function applyWordChanges(
  current: WordSlice,
  incoming: WordSlice,
  focused: WordKey | null
): { words: Partial<SocialCardWords>; note?: string; held: HeldWord | null } {
  const words: Partial<SocialCardWords> = {};
  let note: string | undefined;
  let held: HeldWord | null = null;
  const consider = (key: WordKey, next: string) => {
    const prev = text(current[key]);
    if (next === prev) return;
    if (key === focused) {
      held = { key, label: WORD_LABEL[key], value: next };
      return;
    }
    if (key === "note") note = next;
    else words[key] = next;
  };
  for (const key of WORD_KEYS) consider(key, text(incoming[key]));
  consider("note", text(incoming.note));
  return { words, note, held };
}
