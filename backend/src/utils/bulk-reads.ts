/**
 * Reading many rows from Supabase: every page of a query, or many ids, without
 * one round trip after another.
 *
 * PostgREST returns at most 1,000 rows per request and does not say that it
 * stopped there. Any read that can grow past that must use `fetchAllPages`.
 */

import { handleSupabaseError } from './db-helpers';

/** PostgREST default max rows per request. */
const SUPABASE_PAGE = 1000;
/** Stay under PostgREST URL limits for `.in()` (a few thousand UUIDs → 400). */
export const IN_FILTER_CHUNK = 100;

export type PageResult<T> = {
  data: T[] | null;
  error: { message?: string } | null;
  count?: number | null;
};
type QueryPage<T> = PromiseLike<PageResult<T>>;

/** Database reads one caller may have in flight at once. */
const MAX_PARALLEL_READS = 10;

/** `Promise.all` over `items`, at most {@link MAX_PARALLEL_READS} at a time. Keeps order. */
export async function mapLimited<T, R>(
  items: T[],
  run: (item: T) => PromiseLike<R>
): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const i = next++;
      out[i] = await run(items[i]);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(MAX_PARALLEL_READS, items.length) }, () => worker())
  );
  return out;
}

/**
 * Read every row of a query. The first page also returns the total, so the
 * other pages are fetched together instead of one after another.
 *
 * `runPage` must pass `count` to `.select()` and sort by a unique column, or
 * pages can repeat or skip rows.
 */
export async function fetchAllPages<T>(
  runPage: (from: number, to: number, count?: { count: 'exact' }) => QueryPage<T>,
  correlationId: string
): Promise<T[]> {
  const readPage = async (from: number, count?: { count: 'exact' }): Promise<PageResult<T>> => {
    const res = await runPage(from, from + SUPABASE_PAGE - 1, count);
    if (res.error) handleSupabaseError(res.error, correlationId);
    return res;
  };

  const first = await readPage(0, { count: 'exact' });
  const out: T[] = [...(first.data ?? [])];
  let lastLength = out.length;
  let from = SUPABASE_PAGE;

  const starts: number[] = [];
  for (; lastLength === SUPABASE_PAGE && from < (first.count ?? 0); from += SUPABASE_PAGE) {
    starts.push(from);
  }
  for (const res of await mapLimited(starts, (start) => readPage(start))) {
    const rows = res.data ?? [];
    for (const row of rows) out.push(row);
    lastLength = rows.length;
  }

  // No total, or rows added since it was counted: read on until a short page.
  for (; lastLength === SUPABASE_PAGE; from += SUPABASE_PAGE) {
    const rows = (await readPage(from)).data ?? [];
    for (const row of rows) out.push(row);
    lastLength = rows.length;
  }
  return out;
}

export function idChunks(ids: string[]): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < ids.length; i += IN_FILTER_CHUNK) {
    out.push(ids.slice(i, i + IN_FILTER_CHUNK));
  }
  return out;
}
