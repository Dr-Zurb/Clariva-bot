"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { Selection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { bringTo, insertLines, insertPicture } from "@/lib/my-notes/commands";
import { noteExtensions } from "@/lib/my-notes/editor";
import { linesToSave, mergeLines } from "@/lib/my-notes/lines";
import { hrefFrom, isPlainlyWebAddress } from "@/lib/my-notes/links";
import { docOf, linesOf } from "@/lib/my-notes/note-doc";
import type { NotePictures } from "@/lib/my-notes/note-pictures";
import type { NoteDoc } from "@/lib/my-notes/notes-store";
import { linesFromHtml, linesFromText } from "@/lib/my-notes/pasted-lines";
import type { NoteLine, NotePicture } from "@/types/own-note";
import { NoteLinkBar } from "./NoteLinkBar";
import { LargePicture, PictureContext, PictureInPage } from "./NotePictureView";
import { NoteToolbar } from "./NoteToolbar";

const TITLE_MAX = 80;

const NOT_A_PICTURE = "That picture could not be opened. A photo or a screenshot works.";

const PAGE_IDEAS = [
  "Topics to study",
  "Fix in clinic",
  "Ask a senior",
  "Calls and follow-ups",
  "To buy",
  "Staff",
  "Interesting cases",
  "Ideas",
];

const EXTENSIONS = noteExtensions(PictureInPage);

/** Marks the page's name while it can be typed. */
const NAME = "data-note-name";

const editorIn = (box: HTMLElement | null): Editor | undefined =>
  box?.querySelector<HTMLElement & { editor?: Editor }>(".ProseMirror")?.editor;

/** Puts the cursor at the end of the page. */
function focusLastLine(editor: Editor | null | undefined): void {
  if (!editor || editor.isDestroyed) return;
  const { state, view } = editor;
  view.dispatch(state.tr.setSelection(Selection.atEnd(state.doc)).scrollIntoView());
  view.focus();
}

/** Puts the cursor in the name of a page with nothing on it, or else on the last line. */
export function focusToWrite(box: HTMLElement | null): void {
  const name = box?.querySelector<HTMLInputElement>(`input[${NAME}]`);
  const editor = editorIn(box);
  const blank = !editor || linesToSave(linesOf(editor.state.doc)).length === 0;
  if (name?.value === "" && blank) name.focus();
  else focusLastLine(editor);
}

const picturesIn = (files: FileList | undefined): File[] =>
  Array.from(files ?? []).filter(({ type }) => type.startsWith("image/"));

/** Opens a link in a new tab, without telling the other site where it was opened from. */
const openLink = (href: string) => window.open(href, "_blank", "noopener,noreferrer");

/** True when the pasted text is one web address, which is then made a link. */
function pasteAddress(view: EditorView, text: string): boolean {
  const href = isPlainlyWebAddress(text) ? hrefFrom(text) : null;
  if (!href) return false;
  const { tr, schema, selection } = view.state;
  const link = schema.marks.link!.create({ href });
  if (selection.empty) tr.replaceSelectionWith(schema.text(text.trim(), [link]), false);
  else tr.addMark(selection.from, selection.to, link);
  view.dispatch(tr.scrollIntoView());
  return true;
}

interface NotePageEditorProps {
  doc: NoteDoc;
  pictures: NotePictures;
  /** The full view has room for the page's name. The small pad has it in its top bar. */
  full: boolean;
  /** "Mon, 21 Dec" on a daily page. Null on a page the doctor named. */
  dayTitle: string | null;
  /** The named pages lines can be moved to. */
  moveTo: ReadonlyArray<{ key: string; title: string }>;
  /** Names already in use. */
  titles: string[];
  onEdit: (change: { title?: string; lines?: NoteLine[] }) => void;
  onMove: (lines: NoteLine[], to: string) => void;
  /** A picture that was ready only after this page had been closed. */
  onLatePicture: (picture: NotePicture) => void;
  /** A click on the empty part of the page. */
  onWrite: () => void;
}

export function NotePageEditor({
  doc,
  pictures,
  full,
  dayTitle,
  moveTo,
  titles,
  onEdit,
  onMove,
  onLatePicture,
  onWrite,
}: NotePageEditorProps) {
  /** A page without a name has a place to type one, also in the small pad. */
  const [naming, setNaming] = useState(doc.title === "");
  const [linking, setLinking] = useState(false);
  const [looking, setLooking] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  /** The page as it is outside the editor, where another screen's changes arrive. */
  const outside = useRef(doc.lines);
  outside.current = doc.lines;
  /** The lines the editor had when it was last the same as the page outside. */
  const agreed = useRef(doc.lines);
  /** Changes from outside wait while a word is being composed, as in Hindi or on a phone. */
  const behind = useRef(false);

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: docOf(doc.lines),
    immediatelyRender: true,
    onUpdate: ({ editor: now }) => {
      const here = linesOf(now.state.doc);
      const lines = behind.current ? mergeLines(agreed.current, here, outside.current) : here;
      agreed.current = here;
      setProblem(null);
      onEdit({ lines });
    },
    editorProps: {
      // The line being written keeps clear of the buttons below it.
      scrollThreshold: 24,
      scrollMargin: 24,
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Page",
        class: "whitespace-pre-wrap focus:outline-none",
      },
      handlePaste: (view, { clipboardData }) => {
        const html = clipboardData?.getData("text/html") ?? "";
        const text = clipboardData?.getData("text/plain") ?? "";
        // Copied from My notes, so it goes back in as it was.
        if (html.includes("data-pm-slice") && html.includes("data-note-")) return false;
        if (pasteAddress(view, text)) return true;
        const lines = html ? linesFromHtml(html) : [];
        // Word also sends a picture of the words. Only a real picture comes without any.
        const files = picturesIn(clipboardData?.files);
        if (lines.length === 0 && files.length > 0) void addPictures.current(files);
        else {
          const pasted = lines.length > 0 || text.trim() === "" ? lines : linesFromText(text);
          insertLines(pasted)(view.state, view.dispatch, view);
        }
        return true;
      },
      handleDrop: (view, event) => {
        const files = picturesIn(event.dataTransfer?.files);
        if (files.length === 0) return false;
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        void addPictures.current(files, at);
        return true;
      },
      handleClick: (_view, _at, event) => {
        const link = (event.target as Element).closest("a[href]");
        if (!link || !(event.metaKey || event.ctrlKey)) return false;
        openLink(link.getAttribute("href")!);
        return true;
      },
      handleDOMEvents: {
        // The last letters arrive just after this event.
        compositionend: () => void window.setTimeout(() => catchUp.current(), 60),
      },
    },
  });

  const catchUp = useRef(() => {});
  catchUp.current = () => {
    if (editor.isDestroyed) return;
    const change = bringTo(editor.state, outside.current);
    behind.current = change !== null && editor.view.composing;
    if (behind.current) return;
    if (change) editor.view.dispatch(change);
    agreed.current = outside.current;
  };
  useLayoutEffect(() => catchUp.current(), [doc.lines]);

  const addPictures = useRef(async (_files: File[], _at?: number) => {});
  addPictures.current = async (files, at) => {
    setProblem(null);
    let place = at;
    for (const file of files) {
      try {
        const picture = await pictures.add(file);
        if (editor.isDestroyed) onLatePicture(picture);
        else {
          const end = editor.state.doc.content.size;
          const where = place === undefined ? undefined : Math.min(place, end);
          insertPicture(picture, where)(editor.state, editor.view.dispatch, editor.view);
          // Once more when the picture has its size, or the cursor is left below the edge.
          requestAnimationFrame(() => {
            if (!editor.isDestroyed) editor.commands.scrollIntoView();
          });
        }
        // The next one goes after this one, where the cursor now is.
        place = undefined;
      } catch {
        setProblem(NOT_A_PICTURE);
      }
    }
  };

  // The link box belongs to the words that were selected when it opened.
  useEffect(() => {
    const close = () => setLinking(false);
    editor.on("focus", close);
    return () => void editor.off("focus", close);
  }, [editor]);

  const pictureTools = useMemo(
    () => ({ pictures, tallest: full ? 24 : 14, onLook: setLooking }),
    [full, pictures],
  );
  const written = linesToSave(doc.lines).length;
  const ideas = PAGE_IDEAS.filter(
    (idea) => !titles.some((title) => title.trim().toLowerCase() === idea.toLowerCase()),
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {full || naming ? (
        <div className="flex items-center gap-1 px-3.5 pt-2">
          {dayTitle !== null ? (
            <h3 className="py-1 text-base font-semibold">{dayTitle}</h3>
          ) : (
            <input
              {...{ [NAME]: "" }}
              value={doc.title ?? ""}
              maxLength={TITLE_MAX}
              aria-label="Page name"
              placeholder="Page name"
              title={full ? "Click to rename" : undefined}
              onChange={(event) => onEdit({ title: event.target.value })}
              onBlur={() => setNaming(!doc.title?.trim())}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                event.preventDefault();
                focusLastLine(editor);
              }}
              className="-mx-1.5 min-w-0 flex-1 rounded-md bg-transparent px-1.5 py-1 text-base font-semibold placeholder:text-muted-foreground hover:bg-muted focus:bg-transparent focus:outline-none"
            />
          )}
        </div>
      ) : null}

      {doc.title === "" && written === 0 && ideas.length > 0 ? (
        <div role="group" aria-label="Ideas for a page" className="flex flex-wrap gap-1.5 px-3.5 pt-1">
          {ideas.map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => {
                // Leaving the name box comes first, as it is still blank at that moment.
                focusLastLine(editor);
                onEdit({ title: idea });
                setNaming(false);
              }}
              className="h-9 rounded-full border border-dashed border-border px-3 text-xs text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-7"
            >
              {idea}
            </button>
          ))}
        </div>
      ) : null}

      <div
        className="min-h-0 flex-1 cursor-text overflow-y-auto overscroll-contain px-3.5 pb-6 pt-2"
        onClick={(event) => {
          if (event.target === event.currentTarget) onWrite();
        }}
      >
        <PictureContext.Provider value={pictureTools}>
          <EditorContent editor={editor} />
        </PictureContext.Provider>
      </div>

      {problem ? (
        <p
          role="alert"
          className="border-t border-border px-3.5 py-1.5 text-sm text-destructive"
        >
          {problem}
        </p>
      ) : null}
      <NoteLinkBar editor={editor} editing={linking} onEditing={setLinking} />
      <NoteToolbar
        editor={editor}
        full={full}
        moveTo={moveTo}
        onMove={onMove}
        onLink={() => setLinking(true)}
        onPictures={(files) => void addPictures.current(files)}
      />
      {looking ? (
        <LargePicture pictures={pictures} id={looking} onClose={() => setLooking(null)} />
      ) : null}
    </div>
  );
}
