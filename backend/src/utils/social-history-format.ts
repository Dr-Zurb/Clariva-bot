/**
 * Social history for anything that leaves the doctor's screen (the prescription
 * PDF, and the preview that copies it in `frontend/lib/cockpit/rx-output-format.ts`).
 *
 * Sexual history is for the doctor only: family members often read the
 * prescription. It stays in the visit and is left out here, so visits saved
 * before this rule print without it too.
 */

import type { SocialHistoryStructured } from '../types/prescription';

const SEPARATOR = ' · ';
/** Where the sexual history part starts: at the beginning, or after a separator. */
const SEXUAL_PART = /(?:^| · )sexual(?: history)?:/i;

/** What follows the first part of `text`. A separator inside brackets belongs to that part. */
function afterFirstPart(text: string): string {
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0 && i > 0 && text.startsWith(SEPARATOR, i)) {
      return text.slice(i + SEPARATOR.length).trim();
    }
  }
  return '';
}

/**
 * `text` is the saved one-line summary, `structured` the boxes it was made from.
 * The summary always ends with sexual history and then the doctor's own notes.
 * So with the boxes at hand, the notes are set aside and everything from sexual
 * history on is dropped, whatever the doctor typed in the sexual history box.
 */
export function formatSocialHistoryForOutput(
  text: string | null | undefined,
  structured?: SocialHistoryStructured | null,
): string | null {
  const full = text?.trim();
  if (!full) return null;
  // Nothing was filled in the sexual history boxes, so these are other words.
  if (structured && !structured.sexual) return full;

  const notes = structured?.notes?.trim() ?? '';
  const summary = notes && full.endsWith(notes) ? full.slice(0, -notes.length) : full;
  const start = summary.search(SEXUAL_PART);
  if (start === -1) return full;

  const before = summary.slice(0, start).trim();
  const after = structured ? notes : afterFirstPart(summary.slice(start).replace(/^ · /, ''));
  return [before, after].filter(Boolean).join(SEPARATOR) || null;
}
