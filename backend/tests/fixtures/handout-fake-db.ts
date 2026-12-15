/**
 * A small in-memory stand-in for the Supabase client, for the handout tests.
 * It knows the handout tables, their unique rules and how they join. It is not a
 * database: the rules in migrations 302 and 303 are checked by their own tests.
 */

type Row = Record<string, unknown>;
type Result = { data: unknown; error: { code: string; message: string } | null; count?: number };

const UNIQUE: Record<string, string[][]> = {
  doctor_handout_versions: [['handout_id', 'version']],
  prescription_handouts: [['prescription_id', 'handout_id']],
  handout_share_links: [['code'], ['prescription_id']],
};

const DEFAULTS: Record<string, Row> = {
  doctor_handouts: {
    folder_id: null,
    use_count: 0,
    last_used_at: null,
    removed_at: null,
    withdrawn_at: null,
  },
  doctor_handout_folders: { parent_id: null, removed_at: null },
};

const DUPLICATE: Result = { data: null, error: { code: '23505', message: 'duplicate key' } };

export class HandoutFakeDb {
  tables: Record<string, Row[]> = {
    doctor_handout_folders: [],
    doctor_handouts: [],
    doctor_handout_versions: [],
    prescription_handouts: [],
    handout_share_links: [],
    prescriptions: [],
  };
  /** Sizes of the stored files. */
  files = new Map<string, number>();
  /** What is in them, for the tests that read a file. */
  contents = new Map<string, Uint8Array>();
  private clock = 0;

  private nextId(): string {
    this.clock += 1;
    return `00000000-0000-4000-8000-${String(this.clock).padStart(12, '0')}`;
  }

  private withJoins(table: string, row: Row): Row {
    const find = (name: string, id: unknown): Row | undefined =>
      this.tables[name]!.find((item) => item.id === id);
    if (table === 'doctor_handouts') {
      return {
        ...row,
        doctor_handout_versions: this.tables.doctor_handout_versions!.filter(
          (v) => v.handout_id === row.id
        ),
      };
    }
    if (table === 'prescription_handouts') {
      return {
        ...row,
        doctor_handouts: this.withJoins(
          'doctor_handouts',
          find('doctor_handouts', row.handout_id)!
        ),
      };
    }
    if (table === 'handout_share_links') {
      return { ...row, prescriptions: find('prescriptions', row.prescription_id) ?? null };
    }
    return row;
  }

  from(table: string): unknown {
    const rows = this.tables[table]!;
    const tests: Array<(row: Row) => boolean> = [];
    let action: () => Row[] | Result = () => rows.filter((row) => tests.every((t) => t(row)));

    const run = (): Result => {
      const out = action();
      if (!Array.isArray(out)) return out;
      return { data: out.map((row) => this.withJoins(table, row)), error: null, count: out.length };
    };
    const query: Record<string, unknown> = {
      select: () => query,
      order: () => query,
      range: (from: number, to: number) => {
        const all = action;
        action = () => (all() as Row[]).slice(from, to + 1);
        return query;
      },
      in: (column: string, values: unknown[]) => {
        tests.push((row) => values.includes(row[column]));
        return query;
      },
      eq: (column: string, value: unknown) => {
        tests.push((row) => row[column] === value);
        return query;
      },
      is: (column: string, value: unknown) => {
        tests.push((row) => (row[column] ?? null) === value);
        return query;
      },
      insert: (input: Row | Row[]) => {
        action = () => this.insert(table, [input].flat());
        return query;
      },
      upsert: (input: Row[], options: { onConflict: string }) => {
        const columns = options.onConflict.split(',');
        action = () =>
          this.insert(
            table,
            input.filter((row) => !rows.some((other) => columns.every((c) => other[c] === row[c])))
          );
        return query;
      },
      update: (patch: Row) => {
        action = () => {
          const found = rows.filter((row) => tests.every((t) => t(row)));
          const others = rows.filter((row) => !found.includes(row));
          const next = found.map((row) => ({ ...row, ...patch }));
          if (table === 'doctor_handout_folders' && this.sameName(next, others)) return DUPLICATE;
          return found.map((row) => Object.assign(row, patch));
        };
        return query;
      },
      delete: () => {
        action = () => {
          this.tables[table] = rows.filter((row) => !tests.every((t) => t(row)));
          return [];
        };
        return query;
      },
      single: async () => this.first(run()),
      maybeSingle: async () => this.first(run()),
      then: (done: (result: Result) => unknown) => Promise.resolve(run()).then(done),
    };
    return query;
  }

  private first(result: Result): Result {
    return { ...result, data: (result.data as Row[] | null)?.[0] ?? null };
  }

  /** Two folders in use, in one place, with one name. */
  private sameName(changed: Row[], others: Row[]): boolean {
    const key = (row: Row): string =>
      [row.doctor_id, row.parent_id, String(row.name).toLowerCase()].join('|');
    const open = [...changed, ...others].filter((row) => row.removed_at === null).map(key);
    return new Set(open).size < open.length;
  }

  private insert(table: string, inputs: Row[]): Row[] | Result {
    const added = inputs.map((input) => ({
      id: this.nextId(),
      created_at: new Date(Date.UTC(2026, 11, 13, 0, 0, this.clock)).toISOString(),
      ...DEFAULTS[table],
      ...input,
    }));
    const rows = this.tables[table]!;
    const clash = (UNIQUE[table] ?? []).some((columns) =>
      added.some((row: Row) => rows.some((other) => columns.every((c) => other[c] === row[c])))
    );
    if (clash || (table === 'doctor_handout_folders' && this.sameName(added, rows))) {
      return DUPLICATE;
    }
    rows.push(...added);
    return added;
  }

  storage = {
    from: () => ({
      createSignedUploadUrl: async (path: string) => ({
        data: { path, token: 'upload' },
        error: null,
      }),
      createSignedUrl: async (path: string) =>
        this.files.has(path)
          ? { data: { signedUrl: `https://files.test/${path}` }, error: null }
          : { data: null, error: { message: 'Object not found' } },
      download: async (path: string) =>
        this.contents.has(path)
          ? { data: new Blob([new Uint8Array(this.contents.get(path)!)]), error: null }
          : { data: null, error: { message: 'Object not found' } },
      list: async (folder: string, options: { search: string }) => ({
        data: [...this.files]
          .filter(([path]) => path === `${folder}/${options.search}`)
          .map(([, size]) => ({ name: options.search, metadata: { size } })),
        error: null,
      }),
      remove: async (paths: string[]) => {
        paths.forEach((path) => this.files.delete(path));
        return { data: null, error: null };
      },
    }),
  };
}
