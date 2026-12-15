/**
 * What the last template did, per section (TPL-D1). The Templates button sits in
 * a section's header and the search box in its body, so the line under the box
 * reads it from here. Held in memory only, for the visit that is open.
 */

import type { TemplateUndo } from "@/lib/cockpit/template-add";
import type { RxTemplateScope } from "@/types/rx-template";

export interface TemplateNotice extends TemplateUndo {
  text: string;
}

/** One system's card shows its line in the Examination section. */
export function templateNoticeSlot(scope: RxTemplateScope): RxTemplateScope {
  switch (scope) {
    case "exam_general":
    case "exam_cvs":
    case "exam_resp":
    case "exam_abd":
    case "exam_cns":
    case "exam_additional_notes":
      return "exam_systemic";
    case "point_of_care":
      return "test_results";
    default:
      return scope;
  }
}

const notices = new Map<string, TemplateNotice>();
const listeners = new Map<string, Set<() => void>>();

/** `sectionId` tells the doctor's own sections apart, which share one scope. */
export function templateNoticeKey(
  visitId: string,
  scope: RxTemplateScope,
  sectionId = "",
): string {
  return `${visitId}:${templateNoticeSlot(scope)}:${sectionId}`;
}

export function readTemplateNotice(key: string): TemplateNotice | null {
  return notices.get(key) ?? null;
}

/** Returns false when no line is on screen to show it. */
export function postTemplateNotice(key: string, notice: TemplateNotice | null): boolean {
  const shown = listeners.get(key);
  if (!shown?.size) return false;
  if (notice) notices.set(key, notice);
  else notices.delete(key);
  shown.forEach((listener) => listener());
  return true;
}

export function subscribeTemplateNotice(key: string, listener: () => void): () => void {
  const shown = listeners.get(key) ?? new Set();
  shown.add(listener);
  listeners.set(key, shown);
  return () => {
    shown.delete(listener);
    if (shown.size > 0) return;
    listeners.delete(key);
    // Kept for a moment: "None" moves the line to another spot in the section.
    queueMicrotask(() => {
      if (!listeners.has(key)) notices.delete(key);
    });
  };
}
