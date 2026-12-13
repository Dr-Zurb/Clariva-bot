/**
 * How investigations should print on the Rx. Twin of
 * frontend/lib/cockpit/investigations-rx-layout.ts — keep the rules in lockstep.
 */

export type InvestigationsRxItem =
  | { kind: 'order'; label: string }
  | { kind: 'package'; label: string; members: string[] };

export type InvestigationsRxRow =
  | { kind: 'pair'; labels: string[] }
  | { kind: 'package'; label: string; members: string[] };

export type InvestigationsRxLayout =
  | { kind: 'list'; items: InvestigationsRxItem[]; note: string | null }
  | { kind: 'paragraph'; text: string };

function parseInvestigationSegments(value: string): string[] {
  return value
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Split on commas, leaving brackets whole. A stray bracket falls back to every comma. */
function splitInvestigationMembers(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    if (depth < 0) break;
    if (ch === ',' && depth === 0) {
      parts.push(body.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(body.slice(start));
  return (depth === 0 ? parts : body.split(','))
    .map((part) => part.trim())
    .filter(Boolean);
}

/** A typed name that holds a comma is kept in brackets inside a package. */
function unwrapInvestigationMember(text: string): string {
  const inner = /^\((.*)\)$/.exec(text)?.[1];
  return inner && splitInvestigationMembers(inner).length > 1 && !/[()]/.test(inner)
    ? inner.trim()
    : text;
}

const INSTRUCTION_START =
  /^(bring|come|please|take|return|keep|show|call|do not)\b/i;

/** `Title: a, b` — a name over at least two tests. */
function isPackageText(text: string): boolean {
  const colon = text.indexOf(':');
  return colon > 0 && splitInvestigationMembers(text.slice(colon + 1)).length > 1;
}

function looksLikeInvestigationNote(text: string): boolean {
  const t = text.trim().replace(/\.$/, '');
  if (!t) return false;
  if (INSTRUCTION_START.test(t)) return true;
  // A long list of tests is a package, not a sentence.
  if (isPackageText(t)) return false;
  return t.split(/\s+/).filter(Boolean).length >= 8;
}

function peelTrailingNote(text: string): { rest: string; note: string | null } {
  const lastDot = text.lastIndexOf('. ');
  if (lastDot < 0) {
    return { rest: text.replace(/\.$/, '').trim(), note: null };
  }
  const rest = text.slice(0, lastDot).trim();
  const last = text.slice(lastDot + 2).trim();
  // "Sr. creatinine, TSH, …" inside a package is still its tests.
  const insidePackage = isPackageText(text) && !INSTRUCTION_START.test(last);
  if (insidePackage || !looksLikeInvestigationNote(last)) {
    return { rest: text.replace(/\.$/, '').trim(), note: null };
  }
  return { rest, note: last };
}

function splitCommaOrders(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (/^[^,]+:\s/.test(trimmed)) return [trimmed];
  return splitInvestigationMembers(trimmed);
}

function peelNoteFromItems(items: string[]): {
  items: string[];
  note: string | null;
} {
  if (items.length < 2) return { items, note: null };
  const last = items[items.length - 1]!;
  if (!looksLikeInvestigationNote(last)) return { items, note: null };
  return { items: items.slice(0, -1), note: last };
}

function peelIndication(rest: string): { body: string; indication: string | null } {
  const idx = rest.indexOf(' — ');
  if (idx < 0) return { body: rest, indication: null };
  const body = rest.slice(0, idx).trim();
  const indication = rest.slice(idx + 3).trim();
  return { body, indication: indication || null };
}

/**
 * `CBC: a, b` → package; `CBC` / `CBC:` → plain order. A panel inside a package
 * keeps its picks on its own line: `Routine: KFT, CBC (Hb, TLC)`.
 */
export function itemFromInvestigationSegment(
  segment: string,
): InvestigationsRxItem {
  const colon = segment.indexOf(':');
  if (colon <= 0) return { kind: 'order', label: segment };

  const title = segment.slice(0, colon).trim();
  if (!title) return { kind: 'order', label: segment };

  const { body, indication } = peelIndication(segment.slice(colon + 1).trim());
  const members = splitInvestigationMembers(body).map(unwrapInvestigationMember);
  const label = indication ? `${title} — ${indication}` : title;
  if (members.length === 0) return { kind: 'order', label };
  return { kind: 'package', label, members };
}

/** Chip-level orders print as headings, same as packages that have members. */
function asTopLevelItem(item: InvestigationsRxItem): InvestigationsRxItem {
  if (item.kind === 'package') return item;
  return { kind: 'package', label: item.label, members: [] };
}

export function rowsFromInvestigationItems(
  items: readonly InvestigationsRxItem[],
): InvestigationsRxRow[] {
  const rows: InvestigationsRxRow[] = [];
  let pair: string[] = [];
  const flushPair = () => {
    if (pair.length === 0) return;
    rows.push({ kind: 'pair', labels: pair });
    pair = [];
  };
  for (const item of items) {
    if (item.kind === 'package') {
      flushPair();
      rows.push({
        kind: 'package',
        label: item.label,
        members: item.members,
      });
      continue;
    }
    pair.push(item.label);
    if (pair.length === 2) flushPair();
  }
  flushPair();
  return rows;
}

export function layoutInvestigationsForRx(
  raw: string | null | undefined,
): InvestigationsRxLayout | null {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed) return null;

  const segments = parseInvestigationSegments(trimmed);
  if (segments.length >= 2) {
    const peeled = peelNoteFromItems(segments);
    return {
      kind: 'list',
      items: peeled.items.map((seg) =>
        asTopLevelItem(itemFromInvestigationSegment(seg)),
      ),
      note: peeled.note,
    };
  }

  const only = segments[0] ?? trimmed;
  const { rest, note } = peelTrailingNote(only);
  const items = splitCommaOrders(rest).map(itemFromInvestigationSegment);
  if (items.length >= 2) return { kind: 'list', items, note };
  if (items.length === 1 && items[0]!.kind === 'package') {
    return { kind: 'list', items, note };
  }
  return { kind: 'paragraph', text: trimmed };
}
