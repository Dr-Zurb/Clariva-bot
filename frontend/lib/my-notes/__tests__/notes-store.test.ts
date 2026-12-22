/** My notes: saving by itself, against a small server in memory. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newLine } from "@/lib/my-notes/lines";
import { isUnsaved, NotesStore, type NotesApi } from "@/lib/my-notes/notes-store";
import type { NoteLine, NotePage } from "@/types/own-note";

const TODAY = "2026-12-21";

const refusal = (status: number, message = "Refused") =>
  Object.assign(new Error(message), { status });
const offline = () => new TypeError("Failed to fetch");

let server: Map<string, NotePage>;
let api: { [K in keyof NotesApi]: ReturnType<typeof vi.fn<NotesApi[K]>> };
let store: NotesStore;

const page = (over: Partial<NotePage> & { id: string }): NotePage => ({
  day: null,
  title: over.day ? null : "Topics to study",
  lines: [],
  version: 1,
  ...over,
});
const tick = (text: string): NoteLine => ({ ...newLine("tick", text), id: `id-${text}` });
/** The database gives a line's parts back in its own order. */
const reordered = ({ id, done, kind, text }: NoteLine): NoteLine => ({ id, done, kind, text });

function find(id: string): NotePage {
  const found = server.get(id);
  if (!found) throw refusal(404, "This page is no longer there");
  return found;
}

const doc = (key: string) => store.getSnapshot().docs.get(key)!;
const texts = (key: string) => doc(key).lines.map(({ text }) => text);
const titles = () => store.getSnapshot().pages.map(({ title }) => title);
const saved = (id: string) => server.get(id)!.lines.map(({ text }) => text);
/** Types on the last line, as the doctor would. */
const type = (key: string, text: string) => {
  const { lines } = doc(key);
  store.edit(key, { lines: [...lines.slice(0, -1), { ...lines.at(-1)!, text }] });
};
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  server = new Map([
    ["today", page({ id: "today", day: TODAY })],
    ["study", page({ id: "study", lines: [tick("old topic")] })],
  ]);
  api = {
    open: vi.fn(async () => ({
      pages: Array.from(server.values(), ({ id, day, title }) => ({ id, day, title })),
      today: find("today"),
    })),
    read: vi.fn(async (id) => find(id)),
    create: vi.fn(async (wanted) => {
      if (!server.has(wanted.id)) server.set(wanted.id, page(wanted));
      return find(wanted.id);
    }),
    save: vi.fn(async (id, { version, ...change }) => {
      const old = find(id);
      if (old.version !== version) throw refusal(409);
      const lines = (change.lines ?? old.lines).map(reordered);
      const next = { ...old, ...change, lines, version: version + 1 };
      server.set(id, next);
      return next;
    }),
    append: vi.fn(async (id, lines) => {
      const old = find(id);
      const next = { ...old, lines: [...old.lines, ...lines], version: old.version + 1 };
      server.set(id, next);
      return next;
    }),
    remove: vi.fn(async (id) => {
      find(id);
      server.delete(id);
    }),
  };
  store = new NotesStore(api);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("saving by itself", () => {
  it("saves once after the typing stops, and then rests", async () => {
    await store.open(TODAY);
    type(TODAY, "s");
    await wait(500);
    type(TODAY, "steroid taper");
    await wait(900);
    expect(api.save).not.toHaveBeenCalled();
    await wait(100);
    expect(saved("today")).toEqual(["steroid taper"]);
    expect(isUnsaved(doc(TODAY))).toBe(false);
    await wait(60_000);
    expect(api.save).toHaveBeenCalledTimes(1);
  });

  it("saves nothing when nothing was written", async () => {
    await store.open(TODAY);
    await store.show("study");
    store.flush();
    await wait(60_000);
    expect(api.save).not.toHaveBeenCalled();
  });

  it("keeps what is typed before today's page has loaded", async () => {
    server.get("today")!.lines = [tick("from the phone")];
    const opening = store.open(TODAY);
    type(TODAY, "typed at once");
    await opening;
    expect(texts(TODAY)).toEqual(["from the phone", "typed at once"]);
    await wait(1_000);
    expect(saved("today")).toEqual(["from the phone", "typed at once"]);
  });

  it("saves what is typed while a save is on its way", async () => {
    await store.open(TODAY);
    type(TODAY, "one");
    store.flush();
    type(TODAY, "one two");
    await wait(1_000);
    expect(saved("today")).toEqual(["one two"]);
  });

  it("tries again by itself, and keeps the words, while the internet is down", async () => {
    await store.open(TODAY);
    api.save.mockRejectedValueOnce(offline()).mockRejectedValueOnce(offline());
    type(TODAY, "steroid taper");
    await wait(1_000);
    expect(doc(TODAY).problem).toContain("Not saved");
    expect(texts(TODAY)).toEqual(["steroid taper"]);
    await wait(20_000);
    expect(doc(TODAY).problem).toBeNull();
    expect(saved("today")).toEqual(["steroid taper"]);
  });

  it("gives the server's reason and does not keep asking when it refuses", async () => {
    await store.open(TODAY);
    api.save.mockRejectedValue(refusal(400, "Too much"));
    type(TODAY, "x");
    await wait(60_000);
    expect(doc(TODAY).problem).toBe("Too much");
    expect(api.save).toHaveBeenCalledTimes(1);
  });

  it("drops the message when the change is taken back", async () => {
    await store.open(TODAY);
    type(TODAY, "x".repeat(5_001));
    await wait(1_000);
    expect(doc(TODAY).problem).toContain("too long");
    expect(api.save).not.toHaveBeenCalled();
    type(TODAY, "");
    expect(doc(TODAY).problem).toBeNull();
  });
});

describe("the same page on two screens", () => {
  it("keeps both when the other screen saved first", async () => {
    await store.open(TODAY);
    server.set("today", page({ id: "today", day: TODAY, lines: [tick("phone")], version: 2 }));
    type(TODAY, "computer");
    await wait(3_000);
    expect(saved("today").sort()).toEqual(["computer", "phone"]);
    expect(isUnsaved(doc(TODAY))).toBe(false);
  });

  it("shows the newer writing when opened again", async () => {
    await store.open(TODAY);
    server.set("today", page({ id: "today", day: TODAY, lines: [tick("phone")], version: 2 }));
    await store.open(TODAY);
    expect(texts(TODAY)).toEqual(["phone", ""]);
    expect(isUnsaved(doc(TODAY))).toBe(false);
  });

  it("says so when the page was deleted there, and lets go of it next time", async () => {
    await store.open(TODAY);
    await store.show("study");
    server.delete("study");
    type("study", "too late");
    await wait(60_000);
    expect(doc("study").problem).toBe("This page is no longer there");
    expect(api.save).toHaveBeenCalledTimes(1);
    await store.open(TODAY);
    expect(store.getSnapshot().docs.has("study")).toBe(false);
  });
});

describe("pages", () => {
  it("keeps a new page only once it has a name or writing", async () => {
    await store.open(TODAY);
    const key = store.newPage();
    expect(store.newPage()).toBe(key);
    store.flush();
    await wait(60_000);
    expect(api.create).not.toHaveBeenCalled();
    expect(titles()).toEqual(["Topics to study"]);

    store.edit(key, { title: "To buy " });
    expect(titles()).toEqual(["To buy ", "Topics to study"]);
    await wait(1_000);
    expect(api.create).toHaveBeenCalledWith({ id: key, title: "To buy", lines: [] });
    type(key, "gloves");
    await wait(60_000);
    expect(saved(key)).toEqual(["gloves"]);
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(api.save).toHaveBeenCalledTimes(1);
    expect(store.newPage()).not.toBe(key);
  });

  it("takes a new page off the list again when its name is rubbed out in time", async () => {
    await store.open(TODAY);
    const key = store.newPage();
    store.edit(key, { title: "T" });
    store.edit(key, { title: "" });
    expect(titles()).toEqual(["Topics to study"]);
    await wait(60_000);
    expect(api.create).not.toHaveBeenCalled();
  });

  it("makes a new page once, even when the first answer never arrives", async () => {
    await store.open(TODAY);
    const key = store.newPage();
    api.create.mockImplementationOnce(async (wanted) => {
      server.set(wanted.id, page(wanted));
      throw offline();
    });
    type(key, "gloves");
    await wait(1_000);
    expect(doc(key).problem).toContain("Not saved");
    type(key, "gloves, large");
    await wait(20_000);
    expect(saved(key)).toEqual(["gloves, large"]);
    expect(doc(key).problem).toBeNull();
  });

  it("keeps a new page on the list while it is on its way to the server", async () => {
    await store.open(TODAY);
    const key = store.newPage();
    type(key, "gloves");
    const before = await api.open(TODAY);
    let answer = (_value: typeof before) => {};
    api.open.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const opening = store.open(TODAY);
    store.flush();
    await wait(0);
    expect(doc(key).isNew).toBe(false);
    answer(before);
    await opening;
    expect(store.getSnapshot().pages.map(({ id }) => id)).toEqual([key, "study"]);
    await store.show(key);
    expect(texts(key)).toEqual(["gloves", ""]);
  });

  it("lists the page last written on first, and leaves days where they are", async () => {
    server.set("fix", page({ id: "fix", title: "Fix in clinic" }));
    server.set("sat", page({ id: "sat", day: "2026-12-19", lines: [tick("a")] }));
    await store.open(TODAY);
    await store.show("fix");
    type("fix", "printer");
    await store.show("2026-12-19");
    type("2026-12-19", "b");
    type(TODAY, "c");
    expect(store.getSnapshot().pages.map(({ id }) => id)).toEqual(["fix", "study", "sat"]);
    await store.move([doc(TODAY).lines[0]!], TODAY, "study");
    expect(store.getSnapshot().pages.map(({ id }) => id)).toEqual(["study", "fix", "sat"]);
    expect(titles()).toEqual(["Topics to study", "Fix in clinic", null]);
  });

  it("renames a page that was not opened, keeping its writing and its place", async () => {
    server.set("fix", page({ id: "fix", title: "Fix in clinic", lines: [tick("printer")] }));
    await store.open(TODAY);
    api.read.mockRejectedValueOnce(offline());
    await store.renamePage("fix", "Fix soon");
    expect(titles()).toEqual(["Topics to study", "Fix in clinic"]);
    expect(store.getSnapshot().problem).toContain("did not go through");

    await store.renamePage("fix", "Fix soon");
    expect(titles()).toEqual(["Topics to study", "Fix soon"]);
    await wait(0);
    expect(api.save).toHaveBeenCalledWith("fix", { version: 1, title: "Fix soon" });
    expect(saved("fix")).toEqual(["printer"]);
  });

  it("leaves nothing behind when a new page is deleted before or while it is saved", async () => {
    await store.open(TODAY);
    const first = store.newPage();
    type(first, "gloves");
    expect(await store.remove(first)).toBe(true);
    await wait(60_000);
    expect(api.create).not.toHaveBeenCalled();

    const second = store.newPage();
    type(second, "gloves");
    store.flush();
    expect(await store.remove(second)).toBe(true);
    await wait(0);
    expect(server.has(second)).toBe(false);
    expect(titles()).toEqual(["Topics to study"]);
  });

  it("moves a line to a page that is not saved yet", async () => {
    await store.open(TODAY);
    const key = store.newPage();
    store.edit(key, { title: "To buy" });
    type(TODAY, "gloves");
    await store.move([doc(TODAY).lines[0]!], TODAY, key);
    expect(texts(TODAY)).toEqual([""]);
    await wait(1_000);
    expect(saved(key)).toEqual(["gloves"]);
    expect(api.append).not.toHaveBeenCalled();
  });

  it("moves several lines together, each keeping its own kind", async () => {
    await store.open(TODAY);
    const lines = [newLine("heading", "Skin"), newLine("plain", "ask"), tick("c")];
    store.edit(TODAY, { lines: [...lines, newLine("plain", "stays")] });
    await store.move(lines, TODAY, "study");
    expect(texts(TODAY)).toEqual(["stays", ""]);
    expect(server.get("study")!.lines.slice(1).map(({ kind }) => kind)).toEqual([
      "heading",
      "plain",
      "tick",
    ]);
  });

  it("keeps a line here that was changed while it was moving", async () => {
    await store.open(TODAY);
    type(TODAY, "steroid");
    const moving = store.move([doc(TODAY).lines[0]!], TODAY, "study");
    type(TODAY, "steroid taper");
    await moving;
    expect(texts(TODAY)).toEqual(["steroid taper"]);
  });

  it("puts a picture that was ready late at the end of its page", async () => {
    await store.open(TODAY);
    type(TODAY, "rash");
    store.addPicture(TODAY, { id: "p1", width: 8, height: 6 });
    expect(doc(TODAY).lines.map(({ kind }) => kind)).toEqual(["plain", "picture", "plain"]);
    await wait(1_000);
    expect(api.save.mock.calls.at(-1)![1].lines).toHaveLength(2);
  });

  it("does not list today's page twice", async () => {
    server.get("today")!.lines = [tick("a")];
    await store.open(TODAY);
    expect(store.getSnapshot().pages.map(({ id }) => id)).toEqual(["study"]);
  });

  it("moves a line to a page as a tick line, and only then takes it away", async () => {
    await store.open(TODAY);
    await store.show("study");
    type(TODAY, "steroid taper");
    const line = doc(TODAY).lines[0]!;
    api.append.mockRejectedValueOnce(offline());
    await store.move([line], TODAY, "study");
    expect(texts(TODAY)).toEqual(["steroid taper"]);
    expect(store.getSnapshot().problem).toContain("did not go through");

    await store.move([line], TODAY, "study");
    expect(store.getSnapshot().problem).toBeNull();
    expect(texts(TODAY)).toEqual([""]);
    expect(texts("study")).toEqual(["old topic", "steroid taper", ""]);
    expect(doc("study").lines[1]!.kind).toBe("tick");
    await wait(1_000);
    expect(saved("study")).toEqual(["old topic", "steroid taper"]);
  });

  it("deletes a page, also one that is already gone, but not when the internet is down", async () => {
    await store.open(TODAY);
    api.remove.mockRejectedValueOnce(offline());
    expect(await store.remove("study")).toBe(false);
    expect(store.getSnapshot().pages).toHaveLength(1);
    server.delete("study");
    expect(await store.remove("study")).toBe(true);
    expect(store.getSnapshot().pages).toHaveLength(0);
  });

  it("keeps yesterday's unsaved words when a new day opens", async () => {
    await store.open(TODAY);
    api.save.mockRejectedValueOnce(offline());
    type(TODAY, "late thought");
    await wait(1_000);
    server.set("next", page({ id: "next", day: "2026-12-22" }));
    api.open.mockResolvedValueOnce({ pages: [], today: find("next") });
    await store.open("2026-12-22");
    await wait(10_000);
    expect(saved("today")).toEqual(["late thought"]);
    expect(saved("next")).toEqual([]);
  });
});
