import { describe, expect, it } from "vitest";
import {
  buildHandoutTree,
  canMoveTo,
  entriesIn,
  entryName,
  folderList,
  oftenGiven,
  pathText,
  quickMatches,
  searchEntries,
  trashEntries,
} from "@/lib/handout-tree";
import type { DoctorHandout, HandoutFolder } from "@/types/handout";

const folder = (
  id: string,
  name: string,
  parentId: string | null = null,
  removedAt: string | null = null,
): HandoutFolder => ({ id, name, parentId, removedAt });
const guide = (
  id: string,
  title: string,
  folderId: string | null = null,
  more: Partial<DoctorHandout> = {},
): DoctorHandout => ({
  id,
  title,
  folderId,
  kind: "pdf",
  linkHost: null,
  version: 1,
  versionAddedAt: "2026-12-01T00:00:00Z",
  useCount: 0,
  lastUsedAt: null,
  removedAt: null,
  hiddenFromPatients: false,
  ...more,
});

const library = {
  folders: [
    folder("knee", "Knee pain"),
    folder("ex", "Exercises", "knee"),
    folder("hi", "Hindi", "ex"),
    folder("bp", "Blood pressure"),
  ],
  handouts: [
    guide("g1", "Stretching", "hi", { useCount: 2, lastUsedAt: "2026-12-01T00:00:00Z" }),
    guide("g10", "Week 10", "ex"),
    guide("g2", "Week 2", "ex", { versionAddedAt: "2026-12-05T00:00:00Z" }),
    guide("g3", "Salt", null, { useCount: 9, lastUsedAt: "2026-11-01T00:00:00Z" }),
  ],
};
const tree = buildHandoutTree(library);
const names = (entries: ReturnType<typeof entriesIn>) => entries.map(entryName);

describe("handout folders", () => {
  it("lists folders first, then guides, with numbers in order", () => {
    expect(names(entriesIn(tree, null, "name"))).toEqual(["Blood pressure", "Knee pain", "Salt"]);
    expect(names(entriesIn(tree, "ex", "name"))).toEqual(["Hindi", "Week 2", "Week 10"]);
    expect(names(entriesIn(tree, "ex", "date"))).toEqual(["Hindi", "Week 2", "Week 10"]);
  });

  it("knows the path and how much is inside", () => {
    expect(pathText(tree, "hi")).toBe("Knee pain › Exercises › Hindi");
    expect(pathText(tree, null)).toBe("Handouts");
    expect(tree.countInside("knee")).toBe(3);
    expect(folderList(tree).map(({ folder: { id }, depth }) => [id, depth])).toEqual([
      ["bp", 0],
      ["knee", 0],
      ["ex", 1],
      ["hi", 2],
    ]);
  });

  it("finds a guide by its folders and its name together", () => {
    expect(names(searchEntries(tree, "knee hindi", "name"))).toEqual(["Stretching"]);
    expect(names(searchEntries(tree, "week", "name"))).toEqual(["Week 2", "Week 10"]);
    expect(names(searchEntries(tree, "exer", "name"))[0]).toBe("Exercises");
    expect(searchEntries(tree, "salt hindi", "name")).toEqual([]);
  });

  it("does not put a folder inside itself", () => {
    const chosen = { handoutIds: [], folderIds: ["knee"] };
    expect(canMoveTo(tree, chosen, "knee")).toBe(false);
    expect(canMoveTo(tree, chosen, "hi")).toBe(false);
    expect(canMoveTo(tree, chosen, "bp")).toBe(true);
    expect(canMoveTo(tree, chosen, null)).toBe(true);
  });

  it("starts with the last one given, then the most used", () => {
    expect(oftenGiven(tree, 6).map(({ id }) => id)).toEqual(["g1", "g3"]);
    expect(oftenGiven(tree, 1).map(({ id }) => id)).toEqual(["g1"]);
  });

  it("shows a guide at the top level when its folder is in the trash", () => {
    const left = buildHandoutTree({
      folders: [folder("a", "A", null, "2026-12-02T00:00:00Z")],
      handouts: [guide("x", "Left behind", "a")],
    });
    expect(names(entriesIn(left, null, "name"))).toEqual(["Left behind"]);
    expect(left.folder("a")).toBeNull();
  });

  it("does not hang on folders that point at each other", () => {
    const loop = buildHandoutTree({
      folders: [folder("a", "A", "b"), folder("b", "B", "a")],
      handouts: [],
    });
    expect(loop.path("a")).toHaveLength(2);
  });
});

describe("handout trash", () => {
  const t1 = "2026-12-02T00:00:00Z";
  const t2 = "2026-12-03T00:00:00Z";

  it("keeps what went together on one line", () => {
    const items = trashEntries({
      folders: [folder("a", "A", null, t2), folder("b", "B", "a", t2)],
      handouts: [
        guide("with", "With", "b", { removedAt: t2 }),
        guide("before", "Before", "b", { removedAt: t1 }),
        guide("used", "Used"),
      ],
    });
    expect(items.map(({ entry }) => entryName(entry))).toEqual(["A", "Before"]);
    expect(items[0]!.handouts.map(({ id }) => id)).toEqual(["with"]);
  });

  it("is empty for an empty library", () => {
    expect(trashEntries(undefined)).toEqual([]);
  });
});

describe("the search box in a visit", () => {
  const found = (search: string, from = tree) => quickMatches(from, search).map(({ title }) => title);

  it("starts with the guides given before, then the rest by name", () => {
    expect(found("")).toEqual(["Stretching", "Salt", "Week 2", "Week 10"]);
  });

  it("puts a name that fits before a guide in a folder that fits", () => {
    const diets = buildHandoutTree({
      folders: [folder("d", "Diet")],
      handouts: [
        guide("1", "Salt", "d", { useCount: 9 }),
        guide("2", "Diabetic diet", null, { useCount: 5 }),
        guide("3", "Diet plan"),
        guide("4", "Diet"),
      ],
    });
    expect(found("diet", diets)).toEqual(["Diet", "Diet plan", "Diabetic diet", "Salt"]);
    expect(found(" DIET plan ", diets)).toEqual(["Diet plan"]);
  });
});
