/**
 * Undo for what a template saved to the patient's chart (TPL-D1). A row the
 * doctor has changed since holds their own writing, so it is left there.
 */

/** Set by the server, not by the doctor. */
const FROM_SERVER = new Set(["doctor_id", "created_at", "updated_at"]);

/** One list leaves a blank out, another gives it as null or as an empty list. */
function written(value: unknown): string {
  const blank = value == null || (Array.isArray(value) && value.length === 0);
  return blank ? "" : JSON.stringify(value);
}

function isUnchanged(made: object, now: object): boolean {
  const before = new Map(Object.entries(made));
  const after = new Map(Object.entries(now));
  return Array.from(new Set([...Array.from(before.keys()), ...Array.from(after.keys())]))
    .filter((key) => !FROM_SERVER.has(key))
    .every((key) => written(before.get(key)) === written(after.get(key)));
}

/**
 * The rows a template made that are still on the chart. Known conditions and
 * Patient background show the same conditions, and an edit reaches one before the
 * other, so each passes the other's list as `alsoListed`.
 */
export function splitChartRows<T extends { id: string }>(
  made: readonly T[],
  now: readonly T[],
  alsoListed: readonly { id: string }[] = [],
): { untouched: T[]; changed: T[] } {
  const untouched: T[] = [];
  const changed: T[] = [];
  for (const row of made) {
    const current = now.find(({ id }) => id === row.id);
    if (!current) continue;
    const other = alsoListed.find(({ id }) => id === row.id);
    const same = isUnchanged(row, current) && (!other || isUnchanged(row, other));
    (same ? untouched : changed).push(current);
  }
  return { untouched, changed };
}

const saving = new Set<Promise<unknown>>();

/**
 * Notes a doctor's edit to a chart row while it is being saved. Clicking Undo is
 * often what takes them out of the box, so the save and the Undo start together.
 */
export function trackChartEdit(save: Promise<unknown>): void {
  saving.add(save);
  const done = () => saving.delete(save);
  save.then(done, done);
}

export async function chartEditsSaved(): Promise<void> {
  while (saving.size > 0) await Promise.allSettled(Array.from(saving));
}

/** Undo must not look as if it did everything when it left something. */
export function tellLeftOnChart(names: readonly string[]): void {
  if (names.length === 0) return;
  window.alert(`You changed this after adding the template, so it stays on the chart: ${names.join(", ")}.`);
}
