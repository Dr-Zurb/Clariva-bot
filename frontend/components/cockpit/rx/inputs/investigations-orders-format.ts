/** Split stored `investigations_orders` into top-level order segments.
 * Semicolons separate orders; commas stay inside customized baskets
 * (`Title: a, b, c` — INV-D11).
 */
export function parseInvestigationsOrders(value: string): string[] {
  const trimmed = value.trim();
  if (!trimmed) return [];
  return trimmed
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Serialize top-level order segments back to the DB string slot. */
export function serializeInvestigationsOrders(chips: string[]): string {
  return chips.join("; ");
}

/**
 * Split a `Title: a, b` body on its commas, leaving brackets whole, so a panel
 * inside a package ("CBC (Hb, TLC)") stays one entry (INV-D12). Text with a
 * stray bracket falls back to every comma.
 */
export function splitInvestigationMembers(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (ch === "(") depth += 1;
    else if (ch === ")") depth -= 1;
    if (depth < 0) break;
    if (ch === "," && depth === 0) {
      parts.push(body.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(body.slice(start));
  return (depth === 0 ? parts : body.split(","))
    .map((part) => part.trim())
    .filter(Boolean);
}

/** A typed name that holds a comma is kept in brackets inside a package. */
export function unwrapInvestigationMember(text: string): string {
  const inner = /^\((.*)\)$/.exec(text)?.[1];
  return inner && splitInvestigationMembers(inner).length > 1 && !/[()]/.test(inner)
    ? inner.trim()
    : text;
}

/** Display label for a flat segment (strip member list after `: ` for baskets). */
export function displayLabelForInvestigationSegment(segment: string): string {
  const colon = segment.indexOf(": ");
  if (colon <= 0) return segment;
  return segment.slice(0, colon).trim() || segment;
}
