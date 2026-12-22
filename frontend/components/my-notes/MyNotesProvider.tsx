"use client";

/**
 * My notes on every doctor page: the pad, the Ctrl/Cmd+J shortcut, and the pages
 * themselves, which outlive closing the pad and changing screen.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import {
  appendNoteLines,
  createNotePage,
  deleteNotePage,
  linkToNotePicture,
  openOwnNotes,
  readNotePage,
  saveNotePage,
  saveNotePicture,
} from "@/lib/api/own-notes";
import { isCockpitAppointmentPath } from "@/lib/dashboard/cockpit-path";
import { dayOf } from "@/lib/my-notes/day";
import { NotePictures } from "@/lib/my-notes/note-pictures";
import { isUnsaved, NotesStore } from "@/lib/my-notes/notes-store";
import { useRegisterCommand } from "@/lib/patient-profile/command-registry";
import { MyNotesPad, type Place } from "./MyNotesPad";
import { MY_NOTES_BUTTON } from "./MyNotesButton";
import { MyNotesContext } from "./my-notes-context";
import { loadNoteEditor } from "./note-editor-code";

const PLACE_KEY = "axolem:my-notes:place";
const HEADER_PX = 56;
const LOAD_EDITOR_AFTER_MS = 1_500;

/** Where the doctor last put the pad, or just under the button that is on screen. */
function startPlace(): Place {
  try {
    const saved = JSON.parse(localStorage.getItem(PLACE_KEY) ?? "null") as Place | null;
    if (Number.isFinite(saved?.top) && Number.isFinite(saved?.right)) return saved!;
  } catch {
    // Storage is switched off, or holds something else.
  }
  const button = Array.from(document.querySelectorAll(`[${MY_NOTES_BUTTON}]`)).find(
    (element) => element.getClientRects().length > 0,
  );
  return { top: (button?.getBoundingClientRect().bottom ?? HEADER_PX) + 8, right: 16 };
}

function rememberPlace(place: Place): void {
  try {
    localStorage.setItem(PLACE_KEY, JSON.stringify(place));
  } catch {
    // The pad still moves; it only starts in its usual place next time.
  }
}

function isShortcut(event: KeyboardEvent): boolean {
  if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return false;
  // A Hindi keyboard gives its own letter for the J key.
  const latin = /^[a-z]$/i.test(event.key);
  return latin ? event.key.toLowerCase() === "j" : event.code === "KeyJ";
}

export function MyNotesProvider({ token, children }: { token: string; children: ReactNode }) {
  const pathname = usePathname();
  const visit = isCockpitAppointmentPath(pathname) ? pathname : null;

  const latestToken = useRef(token);
  latestToken.current = token;
  const [store] = useState(
    () =>
      new NotesStore({
        open: (today) => openOwnNotes(latestToken.current, today),
        read: (id) => readNotePage(latestToken.current, id),
        create: (page) => createNotePage(latestToken.current, page),
        save: (id, change) => saveNotePage(latestToken.current, id, change),
        append: (id, lines) => appendNoteLines(latestToken.current, id, lines),
        remove: (id) => deleteNotePage(latestToken.current, id),
      }),
  );
  const notes = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const [pictures] = useState(
    () =>
      new NotePictures({
        save: (id, file) => saveNotePicture(latestToken.current, id, file),
        link: (id) => linkToNotePicture(latestToken.current, id),
      }),
  );
  const pictureStatus = useSyncExternalStore(pictures.subscribe, pictures.status, pictures.status);

  const [pad, setPad] = useState<{ today: string; selected: string; full: boolean } | null>(null);
  const [place, setPlace] = useState<Place>({ top: HEADER_PX, right: 16 });
  const [writeRequest, setWriteRequest] = useState(0);
  const [shortcut, setShortcut] = useState("Ctrl J");
  const padRef = useRef<HTMLElement>(null);
  const returnTo = useRef<Element | null>(null);

  const isOpen = pad !== null;
  const selected = pad?.selected;

  const close = useCallback(() => {
    if (padRef.current?.contains(document.activeElement) && returnTo.current?.isConnected) {
      (returnTo.current as HTMLElement).focus({ preventScroll: true });
    }
    setPad(null);
    store.flush();
  }, [store]);

  const toggle = useCallback(() => {
    if (isOpen) return close();
    returnTo.current = document.activeElement;
    const today = dayOf(new Date());
    void store.open(today);
    setPlace(startPlace());
    setPad({ today, selected: today, full: false });
  }, [close, isOpen, store]);

  const write = useCallback(() => {
    if (selected) store.addLineToWriteOn(selected);
    setWriteRequest((count) => count + 1);
  }, [selected, store]);

  const onShortcut = useCallback(() => {
    // An open window or menu keeps the keyboard; the pad would sit behind it.
    if (document.body.style.pointerEvents === "none") return;
    if (isOpen && !padRef.current?.contains(document.activeElement)) {
      if (document.activeElement !== document.body) returnTo.current = document.activeElement;
      write();
    } else toggle();
  }, [isOpen, toggle, write]);

  // A patient may be able to see the screen, so every visit starts with the pad shut.
  useEffect(() => {
    if (visit === null) return;
    setPad(null);
    store.flush();
  }, [store, visit]);

  useEffect(() => {
    const timer = window.setTimeout(
      // The pad tries again when it opens.
      () => void loadNoteEditor().catch(() => undefined),
      LOAD_EDITOR_AFTER_MS,
    );
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (/Mac|iPhone|iPad/i.test(navigator.userAgent)) setShortcut("⌘J");
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isShortcut(event)) return;
      event.preventDefault();
      if (!event.repeat) onShortcut();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onShortcut]);

  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === "hidden") store.flush();
    };
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("online", store.flush);
    window.addEventListener("online", pictures.flush);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("online", store.flush);
      window.removeEventListener("online", pictures.flush);
      store.flush();
    };
  }, [pictures, store]);

  const docs = Array.from(notes.docs.values());
  const unsaved = pictureStatus !== "saved" || docs.some(isUnsaved);
  const notSaved =
    pictureStatus === "waiting" || docs.some((doc) => doc.problem !== null && isUnsaved(doc));

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  useRegisterCommand(
    useMemo(
      () => ({
        id: "my-notes",
        label: "My notes",
        keywords: ["note", "study", "remember", "to do", "page"],
        group: "Other" as const,
        shortcutHint: shortcut,
        action: toggle,
      }),
      [shortcut, toggle],
    ),
  );

  const value = useMemo(
    () => ({ open: isOpen, notSaved, shortcut, toggle }),
    [isOpen, notSaved, shortcut, toggle],
  );

  return (
    <MyNotesContext.Provider value={value}>
      {children}
      {pad ? (
        <MyNotesPad
          ref={padRef}
          store={store}
          notes={notes}
          pictures={pictures}
          pictureStatus={pictureStatus}
          today={pad.today}
          selected={pad.selected}
          onSelect={(key) => {
            store.flush();
            if (key === pad.today) store.addLineToWriteOn(key);
            else void store.show(key);
            setPad((now) => now && { ...now, selected: key });
            setWriteRequest((count) => count + 1);
          }}
          full={pad.full}
          onFull={(full) => setPad({ ...pad, full })}
          place={place}
          onPlace={setPlace}
          onPlaced={() => rememberPlace(place)}
          writeRequest={writeRequest}
          onWrite={write}
          onClose={close}
        />
      ) : null}
    </MyNotesContext.Provider>
  );
}
