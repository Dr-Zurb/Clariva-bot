/** My notes: the pad, its shortcut, the pages, and the full view. */

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MyNotesButton } from "@/components/my-notes/MyNotesButton";
import { MyNotesProvider } from "@/components/my-notes/MyNotesProvider";
import { loadNoteEditor } from "@/components/my-notes/note-editor-code";
import { dayName, dayOf } from "@/lib/my-notes/day";
import type { NewNotePage, NoteLine, NoteLineKind, NotePage } from "@/types/own-note";

const api = vi.hoisted(() => ({
  openOwnNotes: vi.fn(),
  readNotePage: vi.fn(),
  createNotePage: vi.fn(),
  saveNotePage: vi.fn(),
  appendNoteLines: vi.fn(),
  deleteNotePage: vi.fn(),
  saveNotePicture: vi.fn(),
  linkToNotePicture: vi.fn(),
}));
vi.mock("@/lib/api/own-notes", () => api);

const route = vi.hoisted(() => ({ path: "/dashboard" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.path }));

const TODAY = dayOf(new Date());
const EARLIER = "2025-03-08";

const line = (text: string, kind: NoteLineKind = "tick", done = false): NoteLine => ({
  id: `id-${text}`,
  kind,
  text,
  done,
});

let server: Map<string, NotePage>;

function screenWithNotes() {
  const ui = () => (
    <MyNotesProvider token="token">
      <MyNotesButton />
      <input aria-label="Complaint" />
    </MyNotesProvider>
  );
  const view = render(ui());
  return {
    goTo: (path: string) => {
      route.path = path;
      view.rerender(ui());
    },
  };
}

const button = () => screen.getByRole("button", { name: /^My notes/ });
const pad = () => screen.queryByRole("dialog", { name: "My notes" });
/** Where the doctor writes. */
const page = () => screen.getByRole("textbox", { name: "Page" });
const editor = () => (page() as HTMLElement & { editor: Editor }).editor;
const texts = () => editor().state.doc.children.map(({ textContent }) => textContent);
/** Puts the cursor in a line, or selects from there to the end of another. */
const select = (from: number, to = from) =>
  act(() => {
    const { state, view } = editor();
    const places: number[] = [];
    state.doc.forEach((_line, pos) => places.push(pos + 1));
    const end = places[to]! + state.doc.child(to).content.size;
    const start = from === to ? end : places[from]!;
    view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, start, end)));
  });
const press = (key: string, over: KeyboardEventInit = {}) =>
  fireEvent.keyDown(page(), { key, ...over });
/** Writes where the cursor is. Each row is a line, started with Enter. */
const write = (text: string) =>
  text.split("\n").forEach((row, i) => {
    if (i > 0) press("Enter");
    act(() => editor().view.dispatch(editor().state.tr.insertText(row)));
  });
const paste = (data: Record<string, string>, files: File[] = []) =>
  fireEvent.paste(page(), {
    clipboardData: { getData: (kind: string) => data[kind] ?? "", files, items: [], types: [] },
  });
const tool = (name: string) => screen.getByRole("button", { name });
const type = (box: HTMLElement, value: string) => fireEvent.change(box, { target: { value } });
/** Lets what was asked of the server arrive. */
const settle = () => act(async () => {});
const pageButton = () => screen.getByRole("button", { name: /^Page: / });
const list = () => screen.queryByRole("navigation", { name: "Pages" });
const listed = () =>
  within(list()!)
    .getAllByRole("button")
    .filter((element) => element.hasAttribute("aria-pressed"))
    .map(({ textContent }) => textContent);
const goToPage = async (name: string) => {
  if (!list()) fireEvent.click(pageButton());
  fireEvent.click(within(list()!).getByRole("button", { name }));
  await settle();
};
const openMenu = (name: string) =>
  fireEvent.keyDown(screen.getByRole("button", { name }), { key: "Enter" });
const item = (name: string) => screen.getByRole("menuitem", { name });
/** Opens a page's menu in the list and presses one of its items. */
const choose = (page: string, action: "Rename" | "Delete") => {
  openMenu(`Rename or delete ${page}`);
  fireEvent.click(item(action));
};
const newPage = () => fireEvent.click(screen.getByRole("button", { name: "New page" }));
const openFull = () => fireEvent.click(screen.getByRole("button", { name: "Open full" }));
const savedTexts = (id: string) => server.get(id)!.lines.map(({ text }) => text);
const pressShortcut = (over: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document.activeElement ?? document.body, {
    key: "j",
    code: "KeyJ",
    ctrlKey: true,
    ...over,
  });

beforeAll(async () => {
  // jsdom measures no text. The editor asks where the cursor is, to scroll to it.
  Range.prototype.getClientRects = () => [] as never;
  Range.prototype.getBoundingClientRect = () => new DOMRect();
  await loadNoteEditor();
});

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  route.path = "/dashboard";
  document.body.style.pointerEvents = "";
  const made = (over: Partial<NotePage> & { id: string }): NotePage => ({
    day: null,
    title: null,
    lines: [],
    version: 1,
    ...over,
  });
  server = new Map([
    ["today", made({ id: "today", day: TODAY })],
    ["study", made({ id: "study", title: "Topics to study", lines: [line("old topic")] })],
    ["fix", made({ id: "fix", title: "Fix in clinic" })],
    ["march", made({ id: "march", day: EARLIER, lines: [line("from March", "plain")] })],
  ]);
  api.openOwnNotes.mockImplementation(async () => ({
    pages: Array.from(server.values(), ({ id, day, title }) => ({ id, day, title })),
    today: server.get("today"),
  }));
  api.readNotePage.mockImplementation(async (_token: string, id: string) => server.get(id));
  api.createNotePage.mockImplementation(async (_token: string, wanted: NewNotePage) => {
    server.set(wanted.id, made(wanted));
    return server.get(wanted.id);
  });
  api.saveNotePage.mockImplementation(async (_token: string, id: string, change: object) => {
    const old = server.get(id)!;
    server.set(id, { ...old, ...change, version: old.version + 1 });
    return server.get(id);
  });
  api.appendNoteLines.mockImplementation(async (_token: string, id: string, added: NoteLine[]) => {
    const old = server.get(id)!;
    server.set(id, { ...old, lines: [...old.lines, ...added], version: old.version + 1 });
    return server.get(id);
  });
  api.deleteNotePage.mockImplementation(async (_token: string, id: string) => {
    server.delete(id);
  });
});

describe("writing during a visit", () => {
  it("opens while typing in the pad, saves by itself, and goes back to the same place", async () => {
    route.path = "/dashboard/appointments/visit-1";
    screenWithNotes();
    const complaint = screen.getByLabelText("Complaint");
    complaint.focus();
    pressShortcut();
    // Straight away, before anything has loaded.
    expect(page()).toHaveFocus();
    write("steroid taper");
    await settle();
    expect(page()).toHaveFocus();
    pressShortcut();
    expect(pad()).toBeNull();
    expect(complaint).toHaveFocus();
    await waitFor(() => expect(savedTexts("today")).toEqual(["steroid taper"]));
  });

  it("starts every visit shut, since a patient may see the screen", async () => {
    const { goTo } = screenWithNotes();
    fireEvent.click(button());
    goTo("/dashboard/patients");
    expect(pad()).not.toBeNull();
    goTo("/dashboard/appointments/visit-1");
    expect(pad()).toBeNull();
    fireEvent.click(button());
    expect(pad()).not.toBeNull();
    goTo("/dashboard/appointments/visit-2");
    expect(pad()).toBeNull();
  });

  it("says on the button when something is not saved, and keeps the words", async () => {
    api.saveNotePage.mockRejectedValue(new TypeError("Failed to fetch"));
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    write("steroid taper");
    press("Escape");
    await waitFor(() => expect(button()).toHaveAccessibleName("My notes, not saved yet"));
    expect(pad()).toBeNull();
    fireEvent.click(button());
    expect(texts()).toContain("steroid taper");
  });
});

describe("the shortcut", () => {
  it("works on a Hindi keyboard, and stays quiet behind an open window", () => {
    screenWithNotes();
    document.body.style.pointerEvents = "none";
    pressShortcut();
    expect(pad()).toBeNull();
    document.body.style.pointerEvents = "";
    pressShortcut({ key: "र" });
    expect(pad()).not.toBeNull();
  });

  it("leaves other keys alone", () => {
    screenWithNotes();
    pressShortcut({ ctrlKey: false });
    pressShortcut({ shiftKey: true });
    expect(pad()).toBeNull();
  });

  it("brings the cursor to a new line when the pad is open but the doctor is elsewhere", async () => {
    screenWithNotes();
    fireEvent.click(button());
    write("one");
    screen.getByLabelText("Complaint").focus();
    pressShortcut();
    expect(page()).toHaveFocus();
    expect(texts()).toEqual(["one", ""]);
    // Nothing holds the cursor now, so closing still goes back to the complaint.
    page().blur();
    pressShortcut();
    pressShortcut();
    expect(pad()).toBeNull();
    expect(screen.getByLabelText("Complaint")).toHaveFocus();
  });
});

describe("the lines of a page", () => {
  it("makes headings and ticks, and ticks one off", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    write("Clinic");
    fireEvent.click(tool("Heading"));
    expect(page()).toHaveFocus();
    expect(tool("Heading")).toHaveAttribute("aria-pressed", "true");
    press("Enter");
    expect(tool("Tick box")).toHaveAttribute("aria-pressed", "true");
    write("order gloves");
    fireEvent.click(screen.getByRole("checkbox", { name: "Done: order gloves" }));
    expect(screen.getByRole("checkbox", { name: "Not done: order gloves" })).toBeChecked();
    fireEvent.click(button());
    await waitFor(() =>
      expect(server.get("today")!.lines).toMatchObject([
        { kind: "heading", text: "Clinic", done: false },
        { kind: "tick", text: "order gloves", done: true },
      ]),
    );
  });

  it("styles what is selected, across lines, and has Undo and Redo in plain sight", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    write("one\ntwo");
    select(0, 1);
    fireEvent.click(tool("Bold"));
    expect(tool("Bold")).toHaveAttribute("aria-pressed", "true");
    openMenu("More tools");
    fireEvent.click(item("Highlight"));
    const styles = () =>
      editor().state.doc.children.map((row) => row.firstChild!.marks.map((mark) => mark.type.name));
    expect(styles()).toEqual([
      ["bold", "highlight"],
      ["bold", "highlight"],
    ]);
    expect(tool("Redo")).toBeDisabled();
    fireEvent.click(tool("Undo"));
    expect(styles()).toEqual([["bold"], ["bold"]]);
    fireEvent.click(tool("Redo"));
    expect(styles()).toEqual([
      ["bold", "highlight"],
      ["bold", "highlight"],
    ]);
    fireEvent.click(tool("Undo"));
    expect(page()).toHaveFocus();
    fireEvent.click(button());
    await waitFor(() =>
      expect(server.get("today")!.lines).toMatchObject([
        { text: "one", marks: [{ kind: "bold", from: 0, to: 3 }] },
        { text: "two", marks: [{ kind: "bold", from: 0, to: 3 }] },
      ]),
    );
  });

  it("moves the selected lines from today to a page", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    openMenu("More tools");
    expect(screen.queryByRole("menuitem", { name: "Move to page…" })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: "Undo" })).toBeNull();
    fireEvent.keyDown(item("Indent"), { key: "Escape" });
    write("stays\nsteroid taper\nvitiligo");
    select(1, 2);
    openMenu("More tools");
    fireEvent.click(item("Move to page…"));
    fireEvent.click(item("Topics to study"));
    await waitFor(() => expect(texts()).toEqual(["stays", ""]));
    expect(savedTexts("study")).toEqual(["old topic", "steroid taper", "vitiligo"]);
    await goToPage("Topics to study");
    expect(texts()).toEqual(["old topic", "steroid taper", "vitiligo", ""]);
  });

  it("brings in lines pasted from a website, with nothing from its server", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    paste({
      "text/html": '<h2>Acne</h2><ul><li>gel<img src="https://track.test/x.gif"></li></ul>',
      "text/plain": "Acne\ngel",
    });
    expect(texts()).toEqual(["Acne", "gel"]);
    expect(page().querySelector("img")).toBeNull();
    fireEvent.click(button());
    await waitFor(() =>
      expect(server.get("today")!.lines).toMatchObject([
        { kind: "heading", text: "Acne" },
        { kind: "list", text: "gel" },
      ]),
    );
  });

  it("shows another screen's writing without moving the cursor", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    write("mine");
    server.set("today", {
      ...server.get("today")!,
      lines: [line("theirs")],
      version: 2,
    });
    api.saveNotePage.mockRejectedValueOnce(Object.assign(new Error("Changed"), { status: 409 }));
    await waitFor(() => expect(texts()).toEqual(["theirs", "mine"]), { timeout: 3_000 });
    write("!");
    expect(texts()).toEqual(["theirs", "mine!"]);
    fireEvent.click(button());
    await waitFor(() => expect(savedTexts("today")).toEqual(["theirs", "mine!"]));
  });

  it("waits for a word being composed, as in Hindi, and then loses nothing", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    write("मे");
    fireEvent.compositionStart(page());
    server.set("today", { ...server.get("today")!, lines: [line("theirs")], version: 2 });
    api.saveNotePage.mockRejectedValueOnce(Object.assign(new Error("Changed"), { status: 409 }));
    fireEvent(window, new Event("online"));
    await waitFor(() => expect(api.readNotePage).toHaveBeenCalled());
    await settle();
    expect(texts()).toEqual(["मे"]);
    write("री");
    write(" जाँच");
    expect(texts()).toEqual(["मेरी जाँच"]);
    fireEvent.compositionEnd(page());
    await waitFor(() => expect(texts()).toEqual(["theirs", "मेरी जाँच"]));
    fireEvent.click(button());
    await waitFor(() => expect(savedTexts("today")).toEqual(["theirs", "मेरी जाँच"]));
  });
});

describe("links", () => {
  const address = () => screen.getByRole("textbox", { name: "Web address" });
  const bar = () => screen.queryByRole("group", { name: "Link" });

  it("links the selected words, and offers to open, change or remove it", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    write("acne guide");
    select(0);
    act(() => void editor().commands.setTextSelection({ from: 6, to: 11 }));
    fireEvent.click(tool("Link"));
    expect(address()).toHaveFocus();
    type(address(), "not an address");
    fireEvent.click(tool("Add link"));
    expect(screen.getByRole("alert")).toHaveTextContent("not a web address");
    type(address(), "example.com/acne");
    fireEvent.click(tool("Add link"));
    expect(page()).toHaveFocus();
    expect(within(bar()!).getByRole("link", { name: "Open" })).toHaveAttribute(
      "href",
      "https://example.com/acne",
    );
    fireEvent.click(tool("Change link"));
    expect(address()).toHaveValue("https://example.com/acne");
    // Only the box closes, and the pad stays.
    fireEvent.keyDown(address(), { key: "Escape" });
    expect(pad()).not.toBeNull();
    act(() => void editor().commands.selectAll());
    expect(bar()).toBeNull();
    act(() => void editor().commands.setTextSelection(8));
    fireEvent.click(tool("Remove link"));
    expect(bar()).toBeNull();
    expect(texts()).toEqual(["acne guide"]);
  });

  it("writes the address in when nothing is selected, and pastes one over words", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    fireEvent.click(tool("Link"));
    type(address(), "https://www.example.com/a/");
    fireEvent.click(tool("Add link"));
    expect(texts()).toEqual(["example.com/a"]);
    write(" and words");
    act(() => void editor().commands.setTextSelection({ from: 19, to: 24 }));
    paste({ "text/plain": "https://example.org" });
    expect(texts()).toEqual(["example.com/a and words"]);
    fireEvent.click(button());
    await waitFor(() =>
      expect(server.get("today")!.lines[0]!.marks).toEqual([
        { kind: "link", from: 0, to: 13, href: "https://www.example.com/a/" },
        { kind: "link", from: 18, to: 23, href: "https://example.org" },
      ]),
    );
  });
});

describe("pictures", () => {
  const photo = new File(["photo"], "rash.png", { type: "image/png" });
  const addFiles = (...files: File[]) =>
    fireEvent.change(screen.getByLabelText("Choose pictures"), { target: { files } });

  beforeEach(() => {
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async ({ name }: File) => {
        if (name.endsWith(".pdf")) throw new Error("not a picture");
        return { width: 800, height: 600, close: () => {} };
      }),
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      fillRect: vi.fn(),
      drawImage: vi.fn(),
    } as never);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) =>
      done(new Blob(["small"], { type: "image/jpeg" })),
    );
    URL.createObjectURL = () => "blob:small";
    api.saveNotePicture.mockResolvedValue(undefined);
    api.linkToNotePicture.mockResolvedValue("https://files.example.test/p");
  });

  it("adds one under the line, shows it large, and removes it", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    write("rash on arm");
    addFiles(photo);
    const picture = await screen.findByRole("img", { name: "Picture in your notes" });
    expect(picture).toHaveAttribute("src", "blob:small");
    write("ask a senior");
    fireEvent.click(tool("Open picture"));
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Picture" }), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Picture" })).toBeNull());
    expect(pad()).not.toBeNull();
    await waitFor(() =>
      expect(server.get("today")!.lines).toMatchObject([
        { text: "rash on arm" },
        { kind: "picture", picture: { width: 800, height: 600 } },
        { text: "ask a senior" },
      ]),
    { timeout: 3_000 });
    const [, id] = api.saveNotePicture.mock.calls[0]!;
    expect(server.get("today")!.lines[1]!.picture!.id).toBe(id);
    fireEvent.click(tool("Remove picture"));
    expect(texts()).toEqual(["rash on arm", "ask a senior"]);
  });

  it("takes a pasted screenshot, but not the picture Word sends of its words", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    paste({}, [photo]);
    await screen.findByRole("img", { name: "Picture in your notes" });
    paste({ "text/html": "<p>words</p>", "text/plain": "words" }, [photo]);
    await settle();
    expect(screen.getAllByRole("img", { name: "Picture in your notes" })).toHaveLength(1);
    expect(texts()).toEqual(["", "words"]);
  });

  it("says when one is not saved, on the button too, and sends it again", async () => {
    api.saveNotePicture.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    addFiles(photo);
    expect(await screen.findByText("Not saved yet")).toBeInTheDocument();
    expect(button()).toHaveAccessibleName("My notes, not saved yet");
    fireEvent.click(tool("Try again"));
    await waitFor(() => expect(screen.queryByText("Not saved yet")).toBeNull());
    expect(api.saveNotePicture).toHaveBeenCalledTimes(2);
  });

  it("says so when a file cannot be opened as a picture, and keeps the page", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    write("a");
    addFiles(new File(["%PDF"], "report.pdf", { type: "application/pdf" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be opened");
    expect(texts()).toEqual(["a"]);
    expect(api.saveNotePicture).not.toHaveBeenCalled();
  });

  it("is not lost when the pad is shut while it is being made smaller", async () => {
    let ready = (_bitmap: object) => {};
    vi.mocked(createImageBitmap).mockReturnValueOnce(
      new Promise<never>((done) => (ready = done as never)),
    );
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    write("rash");
    addFiles(photo);
    fireEvent.click(button());
    await act(async () => ready({ width: 8, height: 6, close: () => {} }));
    fireEvent.click(button());
    expect(await screen.findByRole("img", { name: "Picture in your notes" })).toBeInTheDocument();
  });

  it("shows a saved picture from its private link", async () => {
    const picture = { id: "11111111-1111-4111-8111-111111111111", width: 8, height: 6 };
    server.get("today")!.lines = [{ ...line("", "picture"), picture }];
    screenWithNotes();
    fireEvent.click(button());
    expect(await screen.findByRole("img", { name: "Picture in your notes" })).toHaveAttribute(
      "src",
      "https://files.example.test/p",
    );
  });
});

describe("the page list", () => {
  it("opens over the page, and picking one leaves the cursor ready to write there", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    expect(list()).toBeNull();
    fireEvent.click(pageButton());
    expect(listed().slice(1)).toEqual([
      "Topics to study",
      "Fix in clinic",
      dayName(EARLIER, TODAY),
    ]);
    expect(screen.queryByRole("textbox", { name: "Find a page" })).toBeNull();
    // The arrow keys start from the page on show.
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(within(list()!).getByRole("button", { name: /^Today/ })).toHaveFocus();
    await goToPage(dayName(EARLIER, TODAY));
    expect(list()).toBeNull();
    expect(texts()).toContain("from March");
    expect(page()).toHaveFocus();
    expect(pageButton()).toHaveAccessibleName(
      `Page: ${dayName(EARLIER, TODAY)}. Show all pages`,
    );
  });

  it("shuts with Escape and goes back to the same line, and a second Escape shuts the pad", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    write("a\nb");
    select(0);
    fireEvent.click(pageButton());
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(list()).toBeNull();
    expect(page()).toHaveFocus();
    write("!");
    expect(texts()).toEqual(["a!", "b"]);
    press("Escape");
    expect(pad()).toBeNull();
  });

  it("finds a page by typing, once there are many", async () => {
    for (let i = 1; i <= 8; i += 1) {
      server.set(`p${i}`, { ...server.get("fix")!, id: `p${i}`, title: `Page ${i}` });
    }
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    fireEvent.click(pageButton());
    fireEvent.keyDown(document.activeElement!, { key: "p" });
    const find = screen.getByRole("textbox", { name: "Find a page" });
    expect(find).toHaveFocus();
    type(find, "nothing like it");
    expect(screen.getByText("No page with that name.")).toBeInTheDocument();
    type(find, "page 7");
    expect(listed()).toEqual(["Page 7"]);
    fireEvent.keyDown(find, { key: "ArrowDown" });
    expect(within(list()!).getByRole("button", { name: "Page 7" })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
    fireEvent.keyDown(find, { key: "Enter" });
    await settle();
    expect(pageButton()).toHaveAccessibleName("Page: Page 7. Show all pages");
  });

  it("does not take the cursor back when a page loads after the doctor has moved on", async () => {
    let answer = (_page: NotePage) => {};
    api.readNotePage.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    await goToPage("Topics to study");
    screen.getByLabelText("Complaint").focus();
    await act(async () => answer(server.get("study")!));
    expect(texts()).toContain("old topic");
    expect(screen.getByLabelText("Complaint")).toHaveFocus();
  });
});

describe("pages", () => {
  it("makes a page from an idea, leaving out names already in use", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    newPage();
    expect(screen.getByRole("textbox", { name: "Page name" })).toHaveFocus();
    const ideas = screen.getByRole("group", { name: "Ideas for a page" });
    expect(within(ideas).queryByText("Topics to study")).toBeNull();
    fireEvent.click(within(ideas).getByText("To buy"));
    expect(pageButton()).toHaveAccessibleName("Page: To buy. Show all pages");
    expect(screen.queryByRole("textbox", { name: "Page name" })).toBeNull();
    expect(page()).toHaveFocus();
    fireEvent.click(button());
    await settle();
    expect(Array.from(server.values(), ({ title }) => title)).toContain("To buy");
  });

  it("does not keep a new page nobody wrote on, however often it is pressed", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    newPage();
    newPage();
    newPage();
    expect(screen.getByRole("textbox", { name: "Page name" })).toHaveFocus();
    fireEvent.click(pageButton());
    expect(listed().slice(1, 3)).toEqual(["New page", "Topics to study"]);
    await goToPage("Topics to study");
    fireEvent.click(pageButton());
    expect(listed()).toHaveLength(4);
    fireEvent.click(button());
    await settle();
    expect(api.createNotePage).not.toHaveBeenCalled();
  });

  it("keeps a new page's words when it cannot be saved, and needs no button to try again", async () => {
    api.createNotePage.mockRejectedValue(new TypeError("Failed to fetch"));
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    newPage();
    write("gloves");
    fireEvent.click(button());
    await settle();
    expect(button()).toHaveAccessibleName("My notes, not saved yet");
    fireEvent.click(button());
    await settle();
    await goToPage("Untitled");
    expect(texts()).toEqual(["gloves", ""]);
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("lets a page be renamed in the full view", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    await goToPage("Fix in clinic");
    expect(screen.queryByRole("textbox", { name: "Page name" })).toBeNull();
    openFull();
    type(screen.getByRole("textbox", { name: "Page name" }), "Fix this month");
    expect(listed()[1]).toBe("Fix this month");
    fireEvent.click(button());
    await settle();
    expect(server.get("fix")!.title).toBe("Fix this month");
  });

  it("renames a page from the small pad's list, also one that was not opened", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    fireEvent.click(pageButton());
    choose("Topics to study", "Rename");
    const name = screen.getByRole("textbox", { name: "New name for Topics to study" });
    expect(name).toHaveFocus();
    type(name, "Study list ");
    fireEvent.keyDown(name, { key: "Enter" });
    expect(listed()).toContain("Study list");
    await waitFor(() => expect(server.get("study")!.title).toBe("Study list"));
    expect(savedTexts("study")).toEqual(["old topic"]);
    expect(list()).not.toBeNull();
  });

  it("keeps the old name on Escape or when the box is left blank, and stays on the list", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    fireEvent.click(pageButton());
    choose("Fix in clinic", "Rename");
    type(screen.getByRole("textbox", { name: "New name for Fix in clinic" }), "Oops");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(listed()).toContain("Fix in clinic");
    expect(list()).not.toBeNull();
    choose("Fix in clinic", "Rename");
    const name = screen.getByRole("textbox", { name: "New name for Fix in clinic" });
    type(name, "  ");
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    await settle();
    expect(listed()).toContain("Fix in clinic");
    expect(api.saveNotePage).not.toHaveBeenCalled();
  });

  it("asks before deleting a page from the list, and never offers it for today", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    await goToPage("Topics to study");
    fireEvent.click(pageButton());
    expect(within(list()!).queryByRole("button", { name: /elete Today/ })).toBeNull();
    choose("Topics to study", "Delete");
    expect(screen.getByText("Delete “Topics to study”?")).toBeInTheDocument();
    expect(item("Keep")).toHaveFocus();
    fireEvent.click(item("Keep"));
    expect(screen.queryByRole("menu")).toBeNull();
    expect(server.has("study")).toBe(true);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Rename or delete Topics to study" })).toHaveFocus(),
    );
    // It opens on the choices again, with the keyboard on the first.
    openMenu("Rename or delete Topics to study");
    await waitFor(() => expect(item("Rename")).toHaveFocus());
    fireEvent.click(item("Delete"));
    fireEvent.click(item("Delete"));
    await settle();
    expect(server.has("study")).toBe(false);
    // The list stays open for the next one, and the pad is back on today.
    expect(listed()).not.toContain("Topics to study");
    expect(pageButton()).toHaveAccessibleName("Page: Today. Show all pages");
  });

  it("closes only the page's menu on Escape", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    fireEvent.click(pageButton());
    openMenu("Rename or delete Fix in clinic");
    fireEvent.keyDown(item("Rename"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(list()).not.toBeNull();
  });

  it("deletes an earlier day in the full view, and leaves the open page alone", async () => {
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    await goToPage("Fix in clinic");
    openFull();
    openMenu(`Delete ${dayName(EARLIER, TODAY)}`);
    expect(screen.queryByRole("menuitem", { name: "Rename" })).toBeNull();
    fireEvent.click(item("Delete"));
    await settle();
    expect(server.has("march")).toBe(false);
    expect(screen.getByRole("textbox", { name: "Page name" })).toHaveValue("Fix in clinic");
  });

  it("says so on the list when a page could not be deleted", async () => {
    api.deleteNotePage.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    screenWithNotes();
    fireEvent.click(button());
    await settle();
    fireEvent.click(pageButton());
    choose("Fix in clinic", "Delete");
    fireEvent.click(item("Delete"));
    await settle();
    expect(within(list()!.parentElement!).getByRole("alert")).toHaveTextContent("did not go through");
    expect(listed()).toContain("Fix in clinic");
  });

  it("lets the doctor write when the notes cannot be loaded, and tries again", async () => {
    api.openOwnNotes.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    screenWithNotes();
    fireEvent.click(button());
    write("steroid taper");
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be loaded");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    fireEvent.click(button());
    await waitFor(() => expect(savedTexts("today")).toEqual(["steroid taper"]));
  });
});

describe("the button", () => {
  it("is not there outside the doctor's pages", () => {
    const { container } = render(<MyNotesButton />);
    expect(container).toBeEmptyDOMElement();
  });
});
