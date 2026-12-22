/**
 * My notes: the pages on this screen, and saving them by themselves.
 *
 * It lives above the pad, so closing the pad or changing page never loses what
 * was typed. Nothing is written to the browser's storage, and nothing is logged.
 */

import type {
  NewNotePage,
  NoteLine,
  NotePage,
  NotePageChange,
  NotePageSummary,
  NotePicture,
} from "@/types/own-note";
import {
  continueLastLine,
  limitProblem,
  linesToSave,
  mergeLines,
  newLine,
  sameLine,
  sameLines,
  withLineToWriteOn,
} from "./lines";

const SAVE_AFTER_MS = 1_000;
const RETRY_AFTER_MS = 10_000;

const NOT_LOADED = "Your notes could not be loaded. Check the internet and try again.";
const NOT_SAVED = "Not saved yet. Check the internet.";
const NOT_DONE = "That did not go through. Check the internet and try again.";

export interface NotesApi {
  open: (today: string) => Promise<{ pages: NotePageSummary[]; today: NotePage }>;
  read: (id: string) => Promise<NotePage>;
  create: (page: NewNotePage) => Promise<NotePage>;
  save: (id: string, change: NotePageChange) => Promise<NotePage>;
  append: (id: string, lines: NoteLine[]) => Promise<NotePage>;
  remove: (id: string) => Promise<void>;
}

/** One page as it is on this screen. */
export interface NoteDoc {
  /** The copy on the server, as last seen. Null until it has loaded, or was first saved. */
  page: NotePage | null;
  /** Made here and not on the server yet. It goes there once it has a name or writing. */
  isNew?: boolean;
  title: string | null;
  lines: NoteLine[];
  saving: boolean;
  /** Why it did not load or save. */
  problem: string | null;
  /** Deleted on another screen. */
  gone?: boolean;
}

export interface NotesSnapshot {
  pages: NotePageSummary[];
  docs: ReadonlyMap<string, NoteDoc>;
  /** Why moving, renaming or deleting did not go through. */
  problem: string | null;
}

/** A daily page is known by its day, so today's can be written on before it has loaded. */
export const pageKey = (page: NotePageSummary): string => page.day ?? page.id;

const statusOf = (error: unknown): number => (error as { status?: number } | null)?.status ?? 0;

/** The server explains a refusal, such as a full page. Anything else is the connection. */
function reasonFor(error: unknown, otherwise: string): string {
  const status = statusOf(error);
  return error instanceof Error && status >= 400 && status < 500 && status !== 401
    ? error.message
    : otherwise;
}

const titleOf = (doc: NoteDoc): string | null => doc.title?.trim() ?? null;

export function isUnsaved(doc: NoteDoc): boolean {
  const lines = linesToSave(doc.lines);
  if (!doc.page) return lines.length > 0 || Boolean(doc.isNew && titleOf(doc));
  return titleOf(doc) !== doc.page.title || !sameLines(lines, doc.page.lines);
}

export class NotesStore {
  private snapshot: NotesSnapshot = { pages: [], docs: new Map(), problem: null };
  private readonly listeners = new Set<() => void>();
  private readonly timers = new Map<string, number>();

  constructor(private readonly api: NotesApi) {}

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = (): NotesSnapshot => this.snapshot;

  /** Loads the list and today's page. Today's can be written on straight away. */
  async open(today: string): Promise<void> {
    const doc = this.doc(today);
    this.put(today, {
      ...(doc ?? { page: null, title: null, lines: [], saving: false }),
      lines: withLineToWriteOn(doc?.lines ?? [], "plain"),
      problem: null,
    });
    // The answer can leave out a page that is still on its way to the server.
    const isNew = (page: NotePageSummary) => Boolean(this.doc(pageKey(page))?.isNew);
    const onTheirWay = this.snapshot.pages.filter(isNew);
    try {
      const answer = await this.api.open(today);
      const listed = new Set(answer.pages.map(({ id }) => id));
      const waiting = this.snapshot.pages.filter(
        (page) => !listed.has(page.id) && (onTheirWay.includes(page) || isNew(page)),
      );
      this.set({ pages: [...waiting, ...answer.pages.filter(({ day }) => day !== today)] });
      this.forgetGonePages();
      this.absorb(answer.today);
    } catch (error) {
      if (!this.doc(today)?.page) this.patch(today, { problem: reasonFor(error, NOT_LOADED) });
    }
  }

  /** Shows a page from the list, with the newest writing on it. */
  async show(key: string): Promise<void> {
    const listed = this.snapshot.pages.find((page) => pageKey(page) === key);
    if (!listed) return;
    const doc = this.doc(key);
    if (doc) this.patch(key, { lines: withLineToWriteOn(doc.lines, "tick"), problem: null });
    else {
      this.put(key, {
        page: null,
        title: listed.title,
        lines: [],
        saving: false,
        problem: null,
      });
    }
    if (doc?.isNew) return;
    try {
      this.absorb(await this.api.read(listed.id));
    } catch (error) {
      if (!this.doc(key)?.page) this.patch(key, { problem: reasonFor(error, NOT_LOADED) });
    }
  }

  /** Makes sure the page ends with a blank line. */
  addLineToWriteOn(key: string): void {
    const doc = this.doc(key);
    if (doc?.lines.length) this.patch(key, { lines: withLineToWriteOn(doc.lines, "plain") });
  }

  /** Puts a picture at the end of a page that is no longer on show. */
  addPicture(key: string, picture: NotePicture): void {
    const doc = this.doc(key);
    if (!doc) return;
    const lines = [...linesToSave(doc.lines), { ...newLine("picture"), picture }];
    this.edit(key, { lines: withLineToWriteOn(lines, "plain") });
  }

  edit(key: string, change: { title?: string; lines?: NoteLine[] }): void {
    this.patch(key, change);
    this.listFirst(key);
    this.saveLater(key, SAVE_AFTER_MS);
  }

  /**
   * Gives the key of a blank page. It is on this screen only, and in no list,
   * until it has a name or writing. A blank one from before is used again.
   */
  newPage(): string {
    const blank = Array.from(this.snapshot.docs).find(
      ([, doc]) => doc.isNew && !doc.saving && !isUnsaved(doc),
    );
    const key = blank?.[0] ?? crypto.randomUUID();
    this.put(key, {
      page: null,
      isNew: true,
      title: "",
      lines: withLineToWriteOn([], "tick"),
      saving: false,
      problem: null,
    });
    return key;
  }

  /** Gives a page another name from the list, also one that was not opened yet. */
  async renamePage(key: string, title: string): Promise<void> {
    const id = this.idOf(key);
    const doc = this.doc(key);
    if (!id) return;
    if (!doc?.page && !doc?.isNew) {
      const before = this.snapshot.pages.find((page) => pageKey(page) === key)?.title ?? null;
      this.rename(key, title);
      const page = await this.attempt(() => this.api.read(id));
      if (!page) {
        this.rename(key, before);
        return;
      }
      this.absorb(page);
    }
    this.patch(key, { title });
    // It keeps its place, so the list does not jump under the doctor's hand.
    this.rename(key, title);
    this.saveLater(key, 0);
  }

  /** True once the page is gone. */
  async remove(key: string): Promise<boolean> {
    const id = this.idOf(key);
    if (!id) return false;
    if (this.doc(key)?.isNew) {
      // Not on the server. If it is on its way there, `save` takes it back out.
      this.drop(key);
      return true;
    }
    const removed = await this.attempt(async () => {
      await this.api.remove(id).catch((error: unknown) => {
        if (statusOf(error) !== 404) throw error;
      });
      return true;
    });
    if (removed) this.drop(key);
    return removed ?? false;
  }

  /** Puts lines at the end of a named page, then takes them off this one. */
  async move(lines: NoteLine[], from: string, to: string): Promise<void> {
    const id = this.idOf(to);
    if (!id || lines.length === 0) return;
    // One plain line, jotted down in a visit, becomes a thing to do on its page.
    const moved = lines.map((line) =>
      lines.length === 1 && line.kind === "plain" ? { ...line, kind: "tick" as const } : line,
    );
    const target = this.doc(to);
    if (target?.isNew) {
      const both = [...linesToSave(target.lines), ...moved];
      this.edit(to, { lines: withLineToWriteOn(both, "tick") });
    } else {
      const page = await this.attempt(() => this.api.append(id, moved));
      if (!page) return;
      if (this.doc(to)) this.absorb(page);
      this.listFirst(to);
    }
    // A line changed while it was moving stays here too, so no words are lost.
    const here = this.doc(from)?.lines ?? [];
    const left = here.filter((line) => !lines.some((gone) => sameLine(gone, line)));
    if (left.length < here.length) this.edit(from, { lines: withLineToWriteOn(left, "plain") });
  }

  /** Saves everything that is waiting, now. */
  readonly flush = (): void => {
    Array.from(this.snapshot.docs.keys()).forEach((key) => void this.save(key));
  };

  private doc(key: string): NoteDoc | undefined {
    return this.snapshot.docs.get(key);
  }

  private idOf(key: string): string | undefined {
    return (
      this.snapshot.pages.find((page) => pageKey(page) === key)?.id ?? this.doc(key)?.page?.id
    );
  }

  private set(change: Partial<NotesSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...change };
    this.listeners.forEach((listener) => listener());
  }

  private put(key: string, doc: NoteDoc): void {
    this.set({ docs: new Map(this.snapshot.docs).set(key, doc) });
  }

  /** Does nothing to a page that has been deleted meanwhile. */
  private patch(key: string, change: Partial<NoteDoc>): void {
    const doc = this.doc(key);
    if (doc) this.put(key, { ...doc, ...change });
  }

  private rename(key: string, title: string | null): void {
    this.set({
      pages: this.snapshot.pages.map((page) => (pageKey(page) === key ? { ...page, title } : page)),
    });
  }

  /** A named page that was just written on leads the list, under the name it has now. */
  private listFirst(key: string): void {
    const { pages } = this.snapshot;
    const doc = this.doc(key);
    const listed = pages.find((page) => pageKey(page) === key);
    if (listed ? listed.day !== null : !doc?.isNew) return;
    const others = pages.filter((page) => page !== listed);
    const blank = doc?.isNew && !isUnsaved(doc);
    const title = doc ? doc.title : listed!.title;
    this.set({ pages: blank ? others : [{ id: listed?.id ?? key, day: null, title }, ...others] });
  }

  private forget(keys: string[]): void {
    const docs = new Map(this.snapshot.docs);
    for (const key of keys) {
      window.clearTimeout(this.timers.get(key));
      this.timers.delete(key);
      docs.delete(key);
    }
    this.set({ docs });
  }

  private drop(key: string): void {
    this.forget([key]);
    this.set({ pages: this.snapshot.pages.filter((page) => pageKey(page) !== key) });
  }

  private forgetGonePages(): void {
    const docs = Array.from(this.snapshot.docs);
    this.forget(docs.filter(([, doc]) => doc.gone).map(([key]) => key));
  }

  /** Runs a one-off action and keeps the reason when it fails. */
  private async attempt<T>(action: () => Promise<T>): Promise<T | null> {
    this.set({ problem: null });
    try {
      return await action();
    } catch (error) {
      this.set({ problem: reasonFor(error, NOT_DONE) });
      return null;
    }
  }

  /** Takes in a page from the server, keeping anything typed here since. */
  private absorb(fresh: NotePage): void {
    const key = pageKey(fresh);
    const doc = this.doc(key);
    if (doc?.page && doc.page.version >= fresh.version) return;
    const here = doc?.lines ?? [];
    const merged = mergeLines(doc?.page?.lines ?? [], here, fresh.lines);
    // A page already on screen has its line to write on, and the cursor may be in it.
    const lines =
      here.length > 0 && merged.length > 0
        ? merged
        : withLineToWriteOn(merged, fresh.day ? "plain" : "tick");
    const renamedHere = doc?.page && titleOf(doc) !== doc.page.title;
    const title = renamedHere ? doc.title : fresh.title;
    this.put(key, {
      page: fresh,
      title,
      // The line waiting on a page that has just loaded goes on from the writing above it.
      lines: doc?.page ? lines : continueLastLine(lines),
      saving: doc?.saving ?? false,
      problem: null,
    });
    this.rename(key, title);
    this.saveLater(key, SAVE_AFTER_MS);
  }

  private saveLater(key: string, wait: number): void {
    window.clearTimeout(this.timers.get(key));
    this.timers.delete(key);
    const doc = this.doc(key);
    if (!doc) return;
    if (!isUnsaved(doc)) {
      if (doc.page && doc.problem) this.patch(key, { problem: null });
      return;
    }
    this.timers.set(
      key,
      window.setTimeout(() => void this.save(key), wait),
    );
  }

  private async save(key: string): Promise<void> {
    const doc = this.doc(key);
    if (!doc || doc.saving || doc.gone || !isUnsaved(doc)) return;
    const { page: old } = doc;
    // Today's page, or one from the list, that has not loaded yet.
    if (!old && !doc.isNew) return;
    const limit = limitProblem(doc.lines);
    if (limit) {
      this.patch(key, { problem: limit });
      return;
    }

    const title = titleOf(doc);
    const lines = linesToSave(doc.lines);
    this.patch(key, { saving: true });
    try {
      const page = old
        ? await this.api.save(old.id, {
            version: old.version,
            ...(title === null || title === old.title ? {} : { title }),
            ...(sameLines(lines, old.lines) ? {} : { lines }),
          })
        : await this.api.create({ id: key, title: title ?? "", lines });
      if (!old && !this.doc(key)) {
        // Deleted here while it was on its way.
        await this.api.remove(page.id);
        return;
      }
      this.patch(key, { page, isNew: false, saving: false, problem: null });
      this.saveLater(key, SAVE_AFTER_MS);
    } catch (error) {
      this.patch(key, { saving: false });
      if (old && statusOf(error) === 409) await this.catchUp(key, old.id);
      else this.saveFailed(key, error);
    }
  }

  /** Another screen saved this page first: put both together, then save that. */
  private async catchUp(key: string, id: string): Promise<void> {
    try {
      this.absorb(await this.api.read(id));
    } catch (error) {
      this.saveFailed(key, error);
    }
  }

  private saveFailed(key: string, error: unknown): void {
    const status = statusOf(error);
    this.patch(key, { problem: reasonFor(error, NOT_SAVED), gone: status === 404 });
    const refused = status >= 400 && status < 500 && status !== 401 && status !== 429;
    if (!refused) this.saveLater(key, RETRY_AFTER_MS);
  }
}
