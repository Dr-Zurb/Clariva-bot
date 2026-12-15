/**
 * One line per test ordered, from `investigations_orders_json`.
 *
 * A package ("Routine test 2: CBC, ESR") is a template's name over its tests
 * (INV-D12), so it opens into those tests. A panel or scan stays one line
 * whatever was picked inside it, and a test listed twice comes out once.
 *
 * Reads only `id`, `label`, `kind`, and `members`. Never requisition text.
 */

export interface InvestigationTestLine {
  id: string;
  label: string;
  kind: string;
}

const CATALOG_KINDS: ReadonlySet<string> = new Set(['panel', 'analyte', 'imaging']);

function records(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is Record<string, unknown> =>
      Boolean(item) && typeof item === 'object' && !Array.isArray(item)
  );
}

function lineFrom(row: Record<string, unknown>): InvestigationTestLine {
  const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
  return { id: text(row.id), label: text(row.label), kind: text(row.kind) };
}

/** An X-ray view (PA, lateral). Typed tests carry a `custom:` id, views do not. */
function isImagingView(line: InvestigationTestLine): boolean {
  return line.kind === 'custom' && !line.id.startsWith('custom:');
}

/**
 * @param wholeIds packages to leave as one line, by id.
 */
export function investigationTestLines(
  raw: unknown,
  wholeIds: ReadonlySet<string> = new Set()
): InvestigationTestLine[] {
  const lines: InvestigationTestLine[] = [];
  const seen = new Set<string>();
  for (const row of records(raw)) {
    const order = lineFrom(row);
    const tests = CATALOG_KINDS.has(order.kind)
      ? []
      : records(row.members)
          .map(lineFrom)
          .filter((test) => test.label);
    // A renamed X-ray ("My film: PA, Lateral") holds views, so it is one test.
    const opens = tests.length > 0 && !tests.some(isImagingView) && !wholeIds.has(order.id);
    for (const line of opens ? tests : [order]) {
      if (!line.label || (line.id && seen.has(line.id))) continue;
      if (line.id) seen.add(line.id);
      lines.push(line);
    }
  }
  return lines;
}
