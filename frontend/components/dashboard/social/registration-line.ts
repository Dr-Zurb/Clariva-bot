/**
 * How a caption reads once the registration line is on it.
 * Matches `social-registration-line-service.ts`, which writes the caption that is posted.
 */

/** Instagram's limit for a caption. */
export const CAPTION_MAX = 2200;

const GAP = "\n\n";

/** The most the doctor can type and still have room for the line. */
export function captionLimit(caption: string, line: string | null): number {
  if (!line || caption.includes(line)) return CAPTION_MAX;
  return CAPTION_MAX - GAP.length - line.length;
}

export function withRegistrationLine(caption: string, line: string | null): string {
  const text = caption.trim();
  if (!line || text.includes(line)) return text;
  if (!text) return line;
  const joined = `${text}${GAP}${line}`;
  return joined.length > CAPTION_MAX ? text : joined;
}
