"use client";

import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { ChevronDown, Lock, Maximize2, Minimize2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { dayName } from "@/lib/my-notes/day";
import type { NotePictures } from "@/lib/my-notes/note-pictures";
import { isUnsaved, pageKey, type NotesSnapshot, type NotesStore } from "@/lib/my-notes/notes-store";
import { cn } from "@/lib/utils";
import { useNoteEditor } from "./note-editor-code";
import { PageList, pageName } from "./PageList";

/** Where the small pad sits: pixels from the top and the right of the window. */
export interface Place {
  top: number;
  right: number;
}

const NOT_OPENED = "This page could not be opened. Check the internet and try again.";

const ICON_BUTTON =
  "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8 sm:w-8";

/** Tab goes round inside the full view, as the page behind it is covered. */
function keepTabInside(event: KeyboardEvent<HTMLElement>): void {
  // Tab moved a line in.
  if (event.defaultPrevented) return;
  const stops = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>('button, input, a[href], [contenteditable="true"]'),
  ).filter((stop) => !stop.matches(":disabled") && stop.getClientRects().length > 0);
  const edge = event.shiftKey ? stops[0] : stops.at(-1);
  if (event.target !== edge) return;
  event.preventDefault();
  (event.shiftKey ? stops.at(-1) : stops[0])?.focus();
}

interface MyNotesPadProps {
  store: NotesStore;
  notes: NotesSnapshot;
  pictures: NotePictures;
  pictureStatus: ReturnType<NotePictures["status"]>;
  today: string;
  /** The page on show. */
  selected: string;
  onSelect: (key: string) => void;
  full: boolean;
  onFull: (full: boolean) => void;
  place: Place;
  onPlace: (place: Place) => void;
  /** The doctor let go of the pad. */
  onPlaced: () => void;
  /** Goes up each time the cursor should move to where the doctor writes next. */
  writeRequest: number;
  onWrite: () => void;
  onClose: () => void;
}

/** The small pad floats over the page without blocking it. The full view covers it. */
export const MyNotesPad = forwardRef<HTMLElement, MyNotesPadProps>(function MyNotesPad(
  {
    store,
    notes,
    pictures,
    pictureStatus,
    today,
    selected,
    onSelect,
    full,
    onFull,
    place,
    onPlace,
    onPlaced,
    writeRequest,
    onWrite,
    onClose,
  },
  ref,
) {
  const pageBox = useRef<HTMLDivElement>(null);
  const nameButton = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; from: Place } | null>(null);
  const [listOpen, setListOpen] = useState(false);
  /** Where the cursor was before the list opened. */
  const beforeList = useRef<HTMLElement | null>(null);

  const listed = notes.pages.find((page) => pageKey(page) === selected);
  const doc = notes.docs.get(selected);
  const day = selected === today ? today : (listed?.day ?? null);
  const title = doc?.title ?? listed?.title;
  const onNewPage = Boolean(doc?.isNew) && !listed;
  const name =
    selected === today
      ? "Today"
      : day
        ? dayName(day, today)
        : onNewPage
          ? "New page"
          : pageName(title);
  const { code, failed, tryAgain } = useNoteEditor();
  const canWrite = Boolean(code && doc && (doc.page || doc.isNew || selected === today));

  const written = useRef(-1);
  const waited = useRef(false);
  useEffect(() => {
    if (written.current === writeRequest) return;
    if (!code || !canWrite) {
      waited.current = true;
      // What is typed meanwhile must not go into the visit behind the pad.
      pageBox.current?.focus({ preventScroll: true });
      return;
    }
    const active = document.activeElement;
    // While the page loaded, the doctor may have gone on to something else.
    const elsewhere =
      waited.current &&
      active !== document.body &&
      !pageBox.current?.closest("section")?.contains(active);
    written.current = writeRequest;
    waited.current = false;
    if (!elsewhere) code.focusToWrite(pageBox.current);
  }, [canWrite, code, writeRequest]);

  useEffect(() => {
    if (listOpen || !beforeList.current) return;
    const back = beforeList.current;
    beforeList.current = null;
    (back.isConnected ? back : nameButton.current)?.focus();
  }, [listOpen]);

  const openList = () => {
    const active = document.activeElement;
    beforeList.current =
      active instanceof HTMLElement && pageBox.current?.contains(active)
        ? active
        : nameButton.current;
    setListOpen(true);
  };
  const go = (key: string) => {
    beforeList.current = null;
    setListOpen(false);
    onSelect(key);
  };
  const deletePage = async (key: string) => {
    // The list stays open, so another page can be deleted.
    if ((await store.remove(key)) && key === selected) onSelect(today);
  };

  const startDrag = (event: PointerEvent<HTMLElement>) => {
    if (full || event.button !== 0 || (event.target as Element).closest("button")) return;
    // A phone shows the pad across the whole width, so there is nowhere to move it.
    if (!window.matchMedia("(min-width: 640px)").matches) return;
    const box = event.currentTarget.parentElement!.getBoundingClientRect();
    const from = { top: box.top, right: window.innerWidth - box.right };
    drag.current = { x: event.clientX, y: event.clientY, from };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveDrag = (event: PointerEvent<HTMLElement>) => {
    if (!drag.current) return;
    const { x, y, from } = drag.current;
    onPlace({ top: from.top + event.clientY - y, right: from.right - (event.clientX - x) });
  };
  const endDrag = () => {
    if (drag.current) onPlaced();
    drag.current = null;
  };

  const waiting = pictureStatus !== "saved" || (doc ? isUnsaved(doc) : false);
  const notSaved = waiting && (pictureStatus === "waiting" || Boolean(doc?.problem));
  const problem = notes.problem ?? doc?.problem ?? (failed ? NOT_OPENED : null);
  const notLoaded = Boolean(doc && !doc.page && !doc.isNew && doc.problem);
  const named = notes.pages.filter((page) => page.day === null && pageKey(page) !== selected);
  const list = {
    pages: notes.pages,
    today,
    selected,
    onNewPage,
    onPick: go,
    onRename: (key: string, name: string) => void store.renamePage(key, name),
    onDelete: deletePage,
  };

  return (
    <>
      {full ? (
        <div aria-hidden className="fixed inset-0 z-50 bg-black/40" onClick={() => onFull(false)} />
      ) : null}
      <section
        ref={ref}
        role="dialog"
        aria-label="My notes"
        aria-modal={full}
        // Small: over the page and its header, under windows and side sheets.
        className={cn(
          "fixed flex flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xl",
          full
            ? "inset-2 z-50 sm:inset-x-[max(1.5rem,calc(50vw-28rem))] sm:inset-y-8"
            : "inset-x-2 top-[--pad-top] z-[45] h-[min(26rem,calc(100dvh-var(--pad-top)-1rem))] sm:left-auto sm:right-[--pad-right] sm:w-[22rem]",
        )}
        style={
          {
            // Kept on screen in any window size.
            "--pad-top": `clamp(0.5rem, ${place.top}px, 100dvh - 20rem)`,
            "--pad-right": `clamp(0.5rem, ${place.right}px, 100vw - 22.5rem)`,
          } as CSSProperties
        }
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape") {
            event.stopPropagation();
            // A page's menu hangs outside the pad, and closes by itself.
            if (!event.currentTarget.contains(event.target as Node)) return;
            if (listOpen) setListOpen(false);
            else onClose();
          } else if (event.key === "Tab" && full) keepTabInside(event);
        }}
      >
        <header
          // Keeps the cursor where it is while the pad is moved.
          onMouseDown={(event) => event.preventDefault()}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className={cn(
            "flex shrink-0 select-none items-center gap-0.5 border-b border-primary/15 bg-primary/[0.12] py-1.5 pl-1.5 pr-1.5",
            !full && "sm:cursor-grab sm:touch-none sm:active:cursor-grabbing",
          )}
        >
          <div className="min-w-0 flex-1">
            <div
              className={cn(
                "flex items-baseline gap-2 px-1.5 text-[11px] leading-4 text-foreground/70",
                full && "sm:text-sm sm:text-foreground",
              )}
            >
              <h2 className={cn(full && "sm:font-semibold")}>My notes</h2>
              <span className="text-[11px]">
                {notSaved ? "Not saved" : waiting ? "Saving…" : null}
              </span>
            </div>
            <button
              ref={nameButton}
              type="button"
              aria-label={`Page: ${name}. Show all pages`}
              aria-expanded={listOpen}
              title="All pages"
              onClick={() => (listOpen ? setListOpen(false) : openList())}
              className={cn(
                "flex h-8 max-w-full items-center gap-1 rounded-md px-1.5 text-sm font-semibold hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-6",
                full && "sm:hidden",
              )}
            >
              <span className="truncate">{name}</span>
              {selected === today ? (
                <span className="shrink-0 text-xs font-normal text-foreground/70">
                  {dayName(today, today)}
                </span>
              ) : null}
              <ChevronDown
                className={cn("h-3.5 w-3.5 shrink-0", listOpen && "rotate-180")}
                aria-hidden
              />
            </button>
          </div>
          <button
            type="button"
            aria-label="New page"
            title="New page"
            onClick={() => go(store.newPage())}
            className={cn(ICON_BUTTON, full && "sm:w-auto sm:gap-1.5 sm:px-2.5")}
          >
            <Plus className="h-4 w-4" aria-hidden />
            {full ? <span className="hidden text-sm sm:inline">New page</span> : null}
          </button>
          <button
            type="button"
            aria-label={full ? "Make small" : "Open full"}
            title={full ? "Make small" : "Open full"}
            onClick={() => {
              setListOpen(false);
              onFull(!full);
            }}
            className={ICON_BUTTON}
          >
            {full ? (
              <Minimize2 className="h-4 w-4" aria-hidden />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden />
            )}
          </button>
          <button
            type="button"
            aria-label="Close my notes"
            title="Close"
            onClick={onClose}
            className={ICON_BUTTON}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </header>

        <div className="relative flex min-h-0 flex-1">
          {full ? (
            <div className="hidden w-56 shrink-0 flex-col border-r border-border sm:flex">
              <PageList {...list} className="flex-1" />
              <p className="flex items-center gap-1.5 border-t border-border px-4 py-2 text-xs text-muted-foreground">
                <Lock className="h-3 w-3" aria-hidden />
                Only you see these
              </p>
            </div>
          ) : null}
          {listOpen ? (
            <PageList
              {...list}
              problem={notes.problem}
              takeFocus
              className={cn("absolute inset-0 z-10 bg-card", full && "sm:hidden")}
            />
          ) : null}

          <div
            ref={pageBox}
            tabIndex={-1}
            // Under the open list the page stays as it was, cursor and all.
            className={cn(
              "flex min-h-0 min-w-0 flex-1 flex-col focus:outline-none",
              listOpen && "invisible",
              listOpen && full && "sm:visible",
            )}
          >
            {problem ? (
              <div
                role="alert"
                className="flex items-center justify-between gap-2 border-b border-border px-3 py-1.5 text-sm text-destructive"
              >
                <span>{problem}</span>
                {notLoaded || failed ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (failed) tryAgain();
                      if (notLoaded) void (selected === today ? store.open(today) : store.show(selected));
                    }}
                  >
                    Try again
                  </Button>
                ) : null}
              </div>
            ) : null}
            {code && doc && canWrite ? (
              <code.NotePageEditor
                key={selected}
                doc={doc}
                pictures={pictures}
                dayTitle={day ? dayName(day, today) : null}
                moveTo={named.map((page) => ({ key: pageKey(page), title: pageName(page.title) }))}
                titles={named.map((page) => page.title ?? "")}
                full={full}
                onEdit={(change) => store.edit(selected, change)}
                onMove={(lines, to) => void store.move(lines, selected, to)}
                onLatePicture={(picture) => store.addPicture(selected, picture)}
                onWrite={onWrite}
              />
            ) : problem ? null : (
              <div className="space-y-2 p-3" aria-label="Loading this page">
                <Skeleton className="h-6 w-1/2" />
                <Skeleton className="h-5 w-full" />
                <Skeleton className="h-5 w-full" />
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
});
