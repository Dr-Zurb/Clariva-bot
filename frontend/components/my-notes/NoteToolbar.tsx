"use client";

import { useRef, useState } from "react";
import type { Command } from "@tiptap/pm/state";
import { useEditorState, type Editor } from "@tiptap/react";
import {
  Bold,
  FileInput,
  Heading,
  Highlighter,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link,
  List,
  ListOrdered,
  MoreHorizontal,
  Redo2,
  SquareCheck,
  Strikethrough,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconTooltip, IconTooltipGroup } from "@/components/ui/icon-tooltip";
import { indentBy, selectedKind, selectedLines, toggleKind } from "@/lib/my-notes/commands";
import { cn } from "@/lib/utils";
import type { NoteLine } from "@/types/own-note";

interface Tool {
  name: string;
  Icon: LucideIcon;
  run: (editor: Editor) => void;
  isOn?: (editor: Editor) => boolean;
  /** Left out for a button that can always be pressed. */
  canRun?: (editor: Editor) => boolean;
}

const run = ({ state, view }: Editor, command: Command) => command(state, view.dispatch, view);

const kindTool = (name: string, Icon: LucideIcon, kind: Parameters<typeof toggleKind>[0]): Tool => ({
  name,
  Icon,
  run: (editor) => run(editor, toggleKind(kind)),
  isOn: ({ state }) => selectedKind(state) === kind,
});

const markTool = (name: string, Icon: LucideIcon, mark: string): Tool => ({
  name,
  Icon,
  run: ({ commands }) => commands.toggleMark(mark),
  isOn: (editor) => editor.isActive(mark),
});

const KINDS: Tool[] = [
  kindTool("Heading", Heading, "heading"),
  kindTool("Tick box", SquareCheck, "tick"),
  kindTool("Bullets", List, "list"),
  kindTool("Numbers", ListOrdered, "number"),
];
const STYLES: Tool[] = [
  markTool("Bold", Bold, "bold"),
  markTool("Italic", Italic, "italic"),
  markTool("Underline", Underline, "underline"),
];
const MORE_STYLES: Tool[] = [
  markTool("Strike through", Strikethrough, "strike"),
  markTool("Highlight", Highlighter, "highlight"),
];
const INDENTS: Tool[] = [
  { name: "Indent", Icon: IndentIncrease, run: (editor) => run(editor, indentBy(1)) },
  { name: "Outdent", Icon: IndentDecrease, run: (editor) => run(editor, indentBy(-1)) },
];
const UNDOS: Tool[] = [
  {
    name: "Undo",
    Icon: Undo2,
    run: ({ commands }) => commands.undo(),
    canRun: (editor) => editor.can().undo(),
  },
  {
    name: "Redo",
    Icon: Redo2,
    run: ({ commands }) => commands.redo(),
    canRun: (editor) => editor.can().redo(),
  },
];
const TOOLS = [...KINDS, ...STYLES, ...MORE_STYLES, ...INDENTS, ...UNDOS];

const BUTTON =
  "inline-flex h-9 min-w-0 flex-1 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 data-[state=open]:bg-muted data-[state=open]:text-foreground sm:h-7";
const IN_FULL = "sm:w-7 sm:flex-none";
const ITEM = "min-h-10 px-2.5 sm:min-h-8";

/** Keeps the cursor, and what is selected, in the page. */
const keepCursor = (event: { preventDefault: () => void }) => event.preventDefault();

const Divider = () => <span aria-hidden className="mx-0.5 h-4 w-px shrink-0 bg-border" />;

type Page = { key: string; title: string };

interface NoteToolbarProps {
  editor: Editor;
  /** The full view has room for every button. The small pad keeps some in a menu. */
  full: boolean;
  /** The named pages lines can be moved to. */
  moveTo: ReadonlyArray<Page>;
  onMove: (lines: NoteLine[], to: string) => void;
  onLink: () => void;
  onPictures: (files: File[]) => void;
}

export function NoteToolbar({
  editor,
  full,
  moveTo,
  onMove,
  onLink,
  onPictures,
}: NoteToolbarProps) {
  const files = useRef<HTMLInputElement>(null);
  const { on, off, canMove } = useEditorState({
    editor,
    selector: ({ editor: now }) => ({
      on: TOOLS.filter(({ isOn }) => isOn?.(now)).map(({ name }) => name),
      off: TOOLS.filter(({ canRun }) => canRun && !canRun(now)).map(({ name }) => name),
      canMove: selectedLines(now.state).length > 0,
    }),
  });

  const press = (tool: Tool) => {
    tool.run(editor);
    editor.view.focus();
  };
  const move = (to: string) => {
    onMove(selectedLines(editor.state), to);
    editor.view.focus();
  };

  const button = (tool: Tool) => (
    <IconTooltip key={tool.name} label={tool.name}>
      <button
        type="button"
        aria-label={tool.name}
        aria-pressed={tool.isOn ? on.includes(tool.name) : undefined}
        disabled={off.includes(tool.name)}
        onMouseDown={keepCursor}
        onClick={() => press(tool)}
        className={cn(
          BUTTON,
          full && IN_FULL,
          on.includes(tool.name) && "bg-primary/10 text-primary hover:text-primary",
        )}
      >
        <tool.Icon className="h-4 w-4" aria-hidden />
      </button>
    </IconTooltip>
  );
  const pages = canMove ? moveTo : [];

  return (
    <div
      role="toolbar"
      aria-label="Writing tools"
      className={cn(
        "flex min-h-12 items-center gap-px border-t border-border px-1.5 sm:min-h-10",
        full && "flex-wrap py-1 sm:gap-0.5 sm:px-2.5",
      )}
    >
      <IconTooltipGroup>
        {KINDS.map(button)}
        <Divider />
        {STYLES.map(button)}
        {full ? MORE_STYLES.map(button) : null}
        <Divider />
        {full ? (
          <>
            {INDENTS.map(button)}
            <Divider />
          </>
        ) : null}
        <IconTooltip label="Link">
          <button
            type="button"
            aria-label="Link"
            onMouseDown={keepCursor}
            onClick={onLink}
            className={cn(BUTTON, full && IN_FULL)}
          >
            <Link className="h-4 w-4" aria-hidden />
          </button>
        </IconTooltip>
        <IconTooltip label="Picture">
          <button
            type="button"
            aria-label="Picture"
            onMouseDown={keepCursor}
            onClick={() => files.current?.click()}
            className={cn(BUTTON, full && IN_FULL)}
          >
            <ImagePlus className="h-4 w-4" aria-hidden />
          </button>
        </IconTooltip>
        <input
          ref={files}
          type="file"
          accept="image/*"
          multiple
          hidden
          aria-label="Choose pictures"
          onChange={(event) => {
            onPictures(Array.from(event.target.files ?? []));
            // So the same picture can be chosen again.
            event.target.value = "";
          }}
        />
        <Divider />
        {UNDOS.map(button)}
      </IconTooltipGroup>
      {full && moveTo.length === 0 ? null : (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger
            aria-label={full ? "Move to another page" : "More tools"}
            title={full ? "Moves the selected lines to another page" : "More"}
            disabled={full && !canMove}
            className={cn(BUTTON, full && "gap-1.5 px-2 text-xs sm:ml-auto sm:flex-none")}
          >
            {full ? (
              <>
                <FileInput className="h-4 w-4" aria-hidden />
                Move to
              </>
            ) : (
              <MoreHorizontal className="h-4 w-4" aria-hidden />
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="max-w-[16rem] rounded-lg"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              editor.view.focus();
            }}
          >
            {full ? (
              <Pages pages={pages} onPick={move} />
            ) : (
              <MoreChoices on={on} off={off} pages={pages} onPress={press} onPick={move} />
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

interface MoreChoicesProps {
  on: string[];
  off: string[];
  pages: ReadonlyArray<Page>;
  onPress: (tool: Tool) => void;
  onPick: (key: string) => void;
}

/** What the small pad has no room for. "Move to" shows the pages in the same place. */
function MoreChoices({ on, off, pages, onPress, onPick }: MoreChoicesProps) {
  const [moving, setMoving] = useState(false);
  if (moving) return <Pages pages={pages} onPick={onPick} />;
  const item = (tool: Tool) => (
    <DropdownMenuItem
      key={tool.name}
      disabled={off.includes(tool.name)}
      onSelect={() => onPress(tool)}
      className={cn(ITEM, on.includes(tool.name) && "text-primary focus:text-primary")}
    >
      <tool.Icon aria-hidden />
      {tool.name}
    </DropdownMenuItem>
  );
  return (
    <div className="w-44">
      {MORE_STYLES.map(item)}
      <DropdownMenuSeparator />
      {INDENTS.map(item)}
      {pages.length > 0 ? (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={(event) => {
              event.preventDefault();
              setMoving(true);
            }}
            className={ITEM}
          >
            <FileInput aria-hidden />
            Move to page…
          </DropdownMenuItem>
        </>
      ) : null}
    </div>
  );
}

function Pages({ pages, onPick }: Pick<MoreChoicesProps, "pages" | "onPick">) {
  return (
    <div className="w-44">
      <DropdownMenuLabel className="px-2.5 text-xs font-medium text-muted-foreground">
        Move to
      </DropdownMenuLabel>
      {pages.map(({ key, title }) => (
        <DropdownMenuItem key={key} onSelect={() => onPick(key)} className={ITEM}>
          <span className="truncate">{title}</span>
        </DropdownMenuItem>
      ))}
    </div>
  );
}
