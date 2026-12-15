/**
 * In-memory stand-in for the Supabase client, for patient list tests with
 * thousands of made-up rows. It keeps the limits that matter at that size:
 * 1,000 rows per response, and no id list too long for a request URL.
 *
 * `rounds` counts requests that had to wait for an earlier one to finish, so a
 * test can check round trips without depending on the clock.
 */

type Row = Record<string, unknown>;
type Result = { data: Row[] | null; error: { message: string } | null; count: number | null };

const MAX_ROWS = 1000;
const MAX_IN_IDS = 200;

function ilike(value: unknown, pattern: string): boolean {
  if (value == null) return false;
  const source = [...pattern]
    .map((ch) => (ch === '%' ? '.*' : ch === '_' ? '.' : ch.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')))
    .join('');
  return new RegExp(`^${source}$`, 'is').test(String(value));
}

export interface FakePatientDb {
  from: (table: string) => unknown;
  /** Make the nth read of a table (1 = first) fail. */
  failRead: (table: string, nth: number) => void;
  stats: { calls: number; rounds: number; maxInFlight: number; rowsRead: number };
}

export function createFakePatientDb(tables: Record<string, Row[]>): FakePatientDb {
  const stats = { calls: 0, rounds: 0, maxInFlight: 0, rowsRead: 0 };
  const reads: Record<string, number> = {};
  const failing = new Set<string>();
  let inFlight = 0;

  const from = (table: string): unknown => {
    const tests: Array<(row: Row) => boolean> = [];
    const orders: Array<{ column: string; ascending: boolean }> = [];
    let range: [number, number] = [0, MAX_ROWS - 1];
    let wantCount = false;
    let problem: string | null = null;

    const resolve = (): Result => {
      if (problem) return { data: null, error: { message: problem }, count: null };
      const rows = (tables[table] ?? []).filter((row) => tests.every((test) => test(row)));
      rows.sort((a, b) => {
        for (const { column, ascending } of orders) {
          const x = String(a[column] ?? '');
          const y = String(b[column] ?? '');
          if (x !== y) return (x < y ? -1 : 1) * (ascending ? 1 : -1);
        }
        return 0;
      });
      const page = rows.slice(range[0], Math.min(range[1] + 1, range[0] + MAX_ROWS));
      stats.rowsRead += page.length;
      return { data: page, error: null, count: wantCount ? rows.length : null };
    };

    const query = {
      select: (_columns: string, options?: { count?: string }) => {
        wantCount = options?.count === 'exact';
        return query;
      },
      eq: (column: string, value: unknown) => {
        tests.push((row) => row[column] === value);
        return query;
      },
      is: (column: string, value: null) => {
        tests.push((row) => (row[column] ?? null) === value);
        return query;
      },
      not: (column: string, _operator: 'is', value: null) => {
        tests.push((row) => (row[column] ?? null) !== value);
        return query;
      },
      in: (column: string, values: string[]) => {
        if (values.length > MAX_IN_IDS) problem = 'URI too long';
        const wanted = new Set(values);
        tests.push((row) => wanted.has(row[column] as string));
        return query;
      },
      gte: (column: string, value: string) => {
        tests.push((row) => row[column] != null && String(row[column]) >= value);
        return query;
      },
      ilike: (column: string, pattern: string) => {
        tests.push((row) => ilike(row[column], pattern));
        return query;
      },
      or: (filters: string) => {
        const parts = filters.split(',').map((part) => {
          const [column, operator, ...rest] = part.split('.');
          if (operator !== 'ilike' || rest.length !== 1) throw new Error(`Bad or() filter: ${part}`);
          return { column, pattern: rest[0] };
        });
        tests.push((row) => parts.some((part) => ilike(row[part.column], part.pattern)));
        return query;
      },
      order: (column: string, options?: { ascending?: boolean }) => {
        orders.push({ column, ascending: options?.ascending !== false });
        return query;
      },
      range: (first: number, last: number) => {
        range = [first, last];
        return query;
      },
      then: (onDone: (result: Result) => unknown, onError?: (error: unknown) => unknown) => {
        stats.calls += 1;
        reads[table] = (reads[table] ?? 0) + 1;
        if (failing.has(`${table}:${reads[table]}`)) problem = 'connection reset';
        inFlight += 1;
        stats.maxInFlight = Math.max(stats.maxInFlight, inFlight);
        const round = stats.rounds + 1;
        return new Promise<Result>((done, fail) => {
          setTimeout(() => {
            inFlight -= 1;
            stats.rounds = Math.max(stats.rounds, round);
            try {
              done(resolve());
            } catch (error) {
              fail(error as Error);
            }
          }, 1);
        }).then(onDone, onError);
      },
    };
    return query;
  };

  return { from, failRead: (table, nth) => failing.add(`${table}:${nth}`), stats };
}
