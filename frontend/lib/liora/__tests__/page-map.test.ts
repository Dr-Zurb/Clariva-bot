import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import {
  HALO_SENSE_PAGES,
  resolveHaloSensePage,
} from "@/lib/liora/page-map";

function discoverDashboardPages(): string[] {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const root = path.resolve(here, "../../../app/dashboard");
  const routes: string[] = [];

  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (entry.name !== "page.tsx") continue;
      const rel = path.relative(root, path.dirname(full));
      const suffix =
        rel === ""
          ? ""
          : `/${rel.split(path.sep).join("/").replace(/\[([^\]]+)\]/g, ":$1")}`;
      routes.push(`/dashboard${suffix}`);
    }
  }

  walk(root);
  return routes.sort();
}

describe("Halo Sense page map", () => {
  it("names every dashboard page, so a new page fails until it is added", () => {
    const discovered = discoverDashboardPages();
    const mapped = HALO_SENSE_PAGES.map((page) => page.pattern)
      .filter((pattern) => pattern !== "/dashboard/social/making")
      .sort();
    expect(mapped).toEqual(discovered);
  });

  it("treats an unknown path as one patient", () => {
    expect(resolveHaloSensePage("/dashboard/not-a-page")).toEqual({
      name: "This page",
      kind: "one-patient",
      known: false,
      pageKey: "/dashboard/not-a-page",
    });
  });

  it("names a known page and keeps a visit chat off the list pages", () => {
    expect(resolveHaloSensePage("/dashboard/social").name).toBe("Social board");
    expect(resolveHaloSensePage("/dashboard/social/making")).toEqual({
      name: "Making card",
      kind: "content",
      known: true,
      pageKey: "/dashboard/social/making",
    });
    expect(resolveHaloSensePage("/dashboard/appointments").kind).toBe(
      "patient-list",
    );
    expect(
      resolveHaloSensePage("/dashboard/appointments/appt-1/chat-history").kind,
    ).toBe("one-patient");
  });
});
