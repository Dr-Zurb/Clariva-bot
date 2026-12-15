import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildHandoutTree } from "@/lib/handout-tree";
import { freeTitle, pickedFromDrop, planUpload, runUpload } from "@/lib/handout-upload";
import type { DoctorHandout, HandoutFolder } from "@/types/handout";

const api = vi.hoisted(() => ({
  createHandout: vi.fn(),
  createHandoutFolder: vi.fn(),
  replaceHandout: vi.fn(),
}));
vi.mock("@/lib/api/handouts", () => api);

const file = (name: string, type = "application/pdf", content = "x") =>
  new File([content], name, { type });
const knee: HandoutFolder = { id: "knee", name: "Knee pain", parentId: null, removedAt: null };
const hindi = { id: "g1", title: "Exercises Hindi", folderId: "knee", removedAt: null } as DoctorHandout;
const tree = buildHandoutTree({ folders: [knee], handouts: [hindi] });

beforeEach(() => {
  vi.resetAllMocks();
  let made = 0;
  api.createHandoutFolder.mockImplementation(async () => ({ id: `new-${(made += 1)}` }));
  api.createHandout.mockImplementation(async (_token, { title }) => ({ id: title }));
  api.replaceHandout.mockImplementation(async (_token, id) => ({ id }));
});

describe("planning an upload", () => {
  it("leaves out system files, and says why others cannot be added", () => {
    const plan = planUpload(
      tree,
      [
        { path: ["Diet"], file: file(".DS_Store", "") },
        { path: ["Diet"], file: file("Thumbs.db", "") },
        { path: [".git"], file: file("a.pdf") },
        { path: [], file: file("walk.avi", "video/x-msvideo") },
        { path: [], file: file("empty.pdf", "application/pdf", "") },
        { path: ["Diet"], file: file("Salt_list.pdf", "") },
      ],
      null,
    );
    expect(plan.items).toEqual([
      expect.objectContaining({ path: ["Diet"], title: "Salt list", existing: null }),
    ]);
    expect(plan.items[0]!.file.type).toBe("application/pdf");
    expect(plan.problems.map(({ name }) => name)).toEqual(["walk.avi", "empty.pdf"]);
  });

  it("sees a name that is taken in the same folder only", () => {
    const pick = (path: string[]) =>
      planUpload(tree, [{ path, file: file("Exercises_Hindi.pdf") }], null).items[0]!.existing;
    expect(pick(["knee PAIN"])).toBe(hindi);
    expect(pick([])).toBeNull();
    expect(pick(["Hip"])).toBeNull();
  });

  it("finds a free name", () => {
    expect(freeTitle("Diet", ["Salt"])).toBe("Diet");
    expect(freeTitle("Diet", ["diet", "Diet (2)"])).toBe("Diet (3)");
  });
});

describe("sending", () => {
  it("makes each missing folder once and uses the ones that are there", async () => {
    const { items } = planUpload(
      tree,
      [
        { path: ["Knee pain", "Week 1"], file: file("a.pdf") },
        { path: ["Knee pain", "Week 1"], file: file("b.pdf") },
        { path: ["Knee pain"], file: file("c.pdf") },
        { path: ["Hip", "Week 1"], file: file("d.pdf") },
      ],
      null,
    );
    const steps: number[] = [];
    const result = await runUpload("t", tree, items, null, (done) => steps.push(done));
    expect(result.failed).toEqual([]);
    expect(result.added).toHaveLength(4);
    expect(steps).toEqual([1, 2, 3, 4]);
    expect(api.createHandoutFolder.mock.calls.map(([, name]) => name).sort()).toEqual([
      "Hip",
      "Week 1",
      "Week 1",
    ]);
    expect(api.createHandoutFolder).toHaveBeenCalledWith("t", "Week 1", "knee");
    const placeOf = (title: string) =>
      api.createHandout.mock.calls.find(([, place]) => place.title === title)![1].folderId;
    expect(placeOf("a")).toBe(placeOf("b"));
    expect(placeOf("c")).toBe("knee");
    expect(placeOf("d")).not.toBe(placeOf("a"));
  });

  it("replaces a taken name, and goes on after a failure", async () => {
    api.createHandout.mockRejectedValueOnce(new Error("Your library is full"));
    const { items } = planUpload(
      tree,
      [
        { path: [], file: file("a.pdf") },
        { path: [], file: file("Exercises Hindi.pdf") },
        { path: [], file: file("b.pdf") },
      ],
      "knee",
    );
    const result = await runUpload("t", tree, items, "knee", () => undefined);
    expect(api.replaceHandout).toHaveBeenCalledWith("t", "g1", expect.anything());
    expect(result.added.map(({ id }) => id).sort()).toEqual(["b", "g1"]);
    expect(result.failed).toEqual([
      { item: expect.objectContaining({ title: "a" }), problem: "Your library is full" },
    ]);
  });
});

describe("a dropped folder", () => {
  it("is read to the end, with the folders inside it", async () => {
    const fileEntry = (name: string) => ({
      isFile: true,
      name,
      file: (done: (file: File) => void) => done(file(name)),
    });
    const folderEntry = (name: string, parts: unknown[][]) => ({
      isFile: false,
      name,
      createReader: () => {
        const left = [...parts, []];
        return { readEntries: (done: (part: unknown) => void) => done(left.shift()) };
      },
    });
    const dropped = folderEntry("Knee", [
      [fileEntry("a.pdf")],
      [folderEntry("Hindi", [[fileEntry("b.pdf")]]), fileEntry("c.pdf")],
    ]);
    const picked = await pickedFromDrop({
      items: [{ kind: "file", webkitGetAsEntry: () => dropped }],
      files: [],
    } as unknown as DataTransfer);
    expect(picked.map((item) => [...item.path, item.file.name].join("/"))).toEqual([
      "Knee/a.pdf",
      "Knee/Hindi/b.pdf",
      "Knee/c.pdf",
    ]);
  });
});
