/**
 * A review line is words with times sitting at character offsets.
 * Each offset is where the caret was when that time was added.
 */

export const REVIEW_MARK_LIMIT = 20;

export type ReviewMark = {
  atMs: number;
  endMs: number | null;
  atIndex: number;
};

export function readReviewLine(root: HTMLElement): {
  text: string;
  marks: ReviewMark[];
} {
  let text = "";
  const marks: ReviewMark[] = [];
  const walk = (node: Node): void => {
    if (node instanceof HTMLElement && node.dataset.reviewTime === "1") {
      const atMs = Number(node.dataset.atMs);
      if (Number.isInteger(atMs) && atMs >= 0) {
        const endRaw = node.dataset.endMs;
        const endMs = endRaw == null || endRaw === "" ? null : Number(endRaw);
        marks.push({
          atMs,
          endMs: Number.isInteger(endMs) && endMs > atMs ? endMs : null,
          atIndex: text.length,
        });
      }
      return;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      text += (node.textContent ?? "").replace(/\u00a0/g, " ");
      return;
    }
    if (!(node instanceof HTMLElement) || node === root) {
      node.childNodes.forEach(walk);
      return;
    }
    if (node.tagName === "BR") {
      text += "\n";
      return;
    }
    const block = node.tagName === "DIV" || node.tagName === "P";
    if (block && text.length > 0 && !text.endsWith("\n")) text += "\n";
    node.childNodes.forEach(walk);
  };
  root.childNodes.forEach(walk);
  return { text, marks };
}

/** Trim the words without moving a time off the character it marks. */
export function packReviewLine(
  text: string,
  marks: readonly ReviewMark[]
): { text: string; marks: ReviewMark[] } {
  const leading = text.length - text.trimStart().length;
  const trimmed = text.trim();
  if (!trimmed) return { text: "", marks: [] };
  return {
    text: trimmed,
    marks: marks.map((mark) => ({
      atMs: mark.atMs,
      endMs: mark.endMs,
      atIndex: Math.min(trimmed.length, Math.max(0, mark.atIndex - leading)),
    })),
  };
}
