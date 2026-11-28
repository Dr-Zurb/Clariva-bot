import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { orderCatalogTraceEntries } from "../investigation-order-catalog";

const snapshotPath = resolve(
  __dirname,
  "../../../../backend/src/services/chart-ai/order-catalog.snapshot.json",
);

describe("order catalog snapshot", () => {
  it("matches the server copy", () => {
    const rows = orderCatalogTraceEntries();
    if (process.env.DUMP_ORDER_CATALOG === "1") {
      writeFileSync(snapshotPath, `${JSON.stringify(rows, null, 2)}\n`);
    }
    const saved = JSON.parse(readFileSync(snapshotPath, "utf8")) as unknown;
    expect(saved).toEqual(rows);
  });
});
