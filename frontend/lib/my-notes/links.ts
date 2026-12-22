/** My notes: which addresses a link can have. The server checks the same thing. */

const HREF_MAX = 2000;

function isAddress(text: string): boolean {
  try {
    return Boolean(new URL(text));
  } catch {
    return false;
  }
}

/** Turns what was typed or pasted into an address, or null when it is not one. */
export function hrefFrom(typed: string): string | null {
  const text = typed.trim();
  if (text === "" || /\s/.test(text) || text.length > HREF_MAX) return null;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(text)) return isAddress(text) ? text : null;
  if (/^[^@/:]+@[^@/:]+\.[a-z]{2,}$/i.test(text)) return `mailto:${text}`;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(text)) return `https://${text}`;
  return null;
}

/**
 * Whether typed text becomes a link by itself. Only what is plainly a web address:
 * "fever.no cough" ends in a real country's letters, but is not one.
 */
export const isPlainlyWebAddress = (text: string): boolean =>
  /^(https?:\/\/|www\.)\S/i.test(text.trim());

/** An address as people say it: without https:// or a last slash. */
export const readableHref = (href: string): string =>
  href.replace(/^(https?:\/\/(www\.)?|mailto:|tel:)/i, "").replace(/\/$/, "");
