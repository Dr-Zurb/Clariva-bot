/**
 * The browser's copy of the complaint list must equal the database's.
 *
 * Replays the migrations that build `complaint_master` and compares. A new
 * migration that touches the table fails the first test until the copy in
 * `complaint-catalog.ts` is updated too.
 */

import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { COMPLAINT_CATALOG } from "@/lib/cockpit/complaint-catalog";

const MIGRATIONS = resolve(__dirname, "../../../../backend/migrations");

function readMigration(prefix: string): string {
  const file = readdirSync(MIGRATIONS).find((name) => name.startsWith(`${prefix}_`));
  return readFileSync(resolve(MIGRATIONS, file!), "utf8")
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("--"))
    .join("\n");
}

const ROW_RE = /\('((?:[^']|'')+)',\s*'\{([^}]*)\}'::text\[\],\s*'([a-z]+)'\)/g;
const RECATEGORISE_RE =
  /UPDATE complaint_master SET category = '([a-z]+)'\s*WHERE lower\(name\) (?:IN \(([^)]*)\)|= '([^']+)')/g;

function replayMigrations() {
  const rows = new Map<string, { name: string; category: string; synonyms: string[] }>();
  // 120 starts with `DELETE FROM complaint_master`, so 117 no longer matters.
  for (const prefix of ["120", "121", "122", "123", "124"]) {
    const sql = readMigration(prefix);
    for (const [, name, synonyms, category] of sql.matchAll(ROW_RE)) {
      const plain = name!.replace(/''/g, "'");
      if (rows.has(plain.toLowerCase())) continue;
      rows.set(plain.toLowerCase(), {
        name: plain,
        category: category!,
        synonyms: synonyms ? synonyms.split(",").map((s) => s.replace(/^"|"$/g, "")) : [],
      });
    }
    for (const [, category, many, one] of sql.matchAll(RECATEGORISE_RE)) {
      const names = one ? [one] : [...many!.matchAll(/'([^']+)'/g)].map((m) => m[1]!);
      for (const name of names) {
        const row = rows.get(name);
        if (row) row.category = category!;
      }
    }
  }
  return [...rows.values()];
}

describe("complaint list copy", () => {
  it("knows every migration that mentions the list (162 only in a comment)", () => {
    const mentions = readdirSync(MIGRATIONS)
      .filter((name) => /^\d+_.*\.sql$/.test(name) && !/ \d+\.sql$/.test(name))
      .filter((name) => readFileSync(resolve(MIGRATIONS, name), "utf8").includes("complaint_master"))
      .map((name) => name.slice(0, 3));
    expect(mentions).toEqual(["117", "120", "121", "122", "123", "124", "162"]);
  });

  it("has the same names, types and other words as the database", () => {
    const fromDatabase = replayMigrations().map(({ name, category, synonyms }) => ({
      name,
      category,
      synonyms,
    }));
    expect(fromDatabase).toHaveLength(187);
    expect(COMPLAINT_CATALOG.map((row) => ({ ...row, synonyms: [...row.synonyms] }))).toEqual(
      fromDatabase,
    );
  });
});
