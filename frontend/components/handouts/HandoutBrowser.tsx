"use client";

/**
 * The handout library, as a file system. Settings shows it on a full page. A visit
 * shows it in a popup, where guides can also be given to the patient.
 */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ChevronRight,
  FolderPlus,
  FolderUp,
  LayoutGrid,
  Link2,
  List,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useDropTarget, useFileChoosers, useKeepPageOnDrop } from "@/components/handouts/file-input";
import {
  entriesLabel,
  MoveDialog,
  NameDialog,
  RemoveDialog,
} from "@/components/handouts/HandoutDialogs";
import { HandoutIcon } from "@/components/handouts/HandoutIcon";
import {
  HandoutItem,
  type HandoutView,
  type ItemAction,
  type SelectMode,
} from "@/components/handouts/HandoutItem";
import {
  HandoutSourceDialog,
  type HandoutSourceTask,
} from "@/components/handouts/HandoutSourceDialog";
import { HandoutTrash } from "@/components/handouts/HandoutTrash";
import { HandoutUploadStatus, useHandoutUpload } from "@/components/handouts/HandoutUploads";
import { useHandoutViewer } from "@/components/handouts/useHandoutViewer";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useHandoutLibrary } from "@/hooks/queries/useHandoutQueries";
import {
  createHandoutFolder,
  fetchHandoutOpenUrl,
  moveHandouts,
  removeHandouts,
  renameHandout,
  renameHandoutFolder,
  restoreHandouts,
} from "@/lib/api/handouts";
import { HANDOUT_PRIVACY_NOTE } from "@/lib/handouts";
import {
  buildHandoutTree,
  canMoveTo,
  entriesIn,
  entryName,
  HANDOUT_ROOT_NAME,
  oftenGiven,
  pathText,
  searchEntries,
  toSelection,
  type HandoutEntry,
  type HandoutSort,
} from "@/lib/handout-tree";
import { pickedFromDrop } from "@/lib/handout-upload";
import { queryKeys } from "@/lib/query/keys";
import { cn } from "@/lib/utils";
import type { DoctorHandout } from "@/types/handout";

const VIEW_KEY = "axolem.handouts.view";
const OFTEN_MAX = 6;

type Question =
  | { type: "new-folder" }
  | { type: "rename"; entry: HandoutEntry }
  | { type: "move" | "remove"; entries: HandoutEntry[] };

/** The last view the doctor used on this computer. */
function useSavedView(): [HandoutView, (view: HandoutView) => void] {
  const [view, setView] = useState<HandoutView>("list");
  useEffect(() => {
    try {
      if (window.localStorage.getItem(VIEW_KEY) === "icons") setView("icons");
    } catch {
      // Storage can be turned off. The list view is fine.
    }
  }, []);
  return [
    view,
    (next) => {
      setView(next);
      try {
        window.localStorage.setItem(VIEW_KEY, next);
      } catch {
        // As above.
      }
    },
  ];
}

export interface HandoutGiving {
  givenIds: readonly string[];
  /** How many more this visit can hold. */
  room: number;
  onGive: (handoutIds: string[]) => Promise<void>;
}

interface HandoutBrowserProps {
  token: string;
  /** The folder on show. Null is the top level. */
  folderId: string | null;
  onFolderChange: (folderId: string | null) => void;
  /** Set in a visit. */
  giving?: HandoutGiving;
  className?: string;
}

export function HandoutBrowser({
  token,
  folderId,
  onFolderChange,
  giving,
  className,
}: HandoutBrowserProps) {
  const queryClient = useQueryClient();
  const library = useHandoutLibrary(token);
  const tree = useMemo(() => buildHandoutTree(library.data), [library.data]);
  const [view, setView] = useSavedView();
  const [sort, setSort] = useState<HandoutSort>("name");
  const [search, setSearch] = useState("");
  const [showTrash, setShowTrash] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [question, setQuestion] = useState<Question | null>(null);
  const [sourceTask, setSourceTask] = useState<HandoutSourceTask | null>(null);
  const [givingIds, setGivingIds] = useState<readonly string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const upload = useHandoutUpload(token);
  const { open: openInViewer, viewer } = useHandoutViewer(
    (handoutId) => fetchHandoutOpenUrl(token, handoutId),
    tree.handouts.some((handout) => handout.kind === "pdf"),
  );
  const anchor = useRef<string | null>(null);
  const dragged = useRef<HandoutEntry[] | null>(null);
  const body = useRef<HTMLDivElement>(null);

  // A folder that is gone (a stale link, or just thrown away) opens the top level.
  const here = tree.folder(folderId)?.id ?? null;
  const searching = search.trim().length > 0;
  const entries = useMemo(
    () => (searching ? searchEntries(tree, search, sort) : entriesIn(tree, here, sort)),
    [tree, here, search, searching, sort],
  );
  const chosen = entries.filter((entry) => selected.has(entry.key));
  const often = giving && here === null && !searching ? oftenGiven(tree, OFTEN_MAX) : [];

  useKeepPageOnDrop();
  const choosers = useFileChoosers((picked) => upload.start(picked, here));

  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.handouts.library() });

  async function run(action: () => Promise<void>) {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function goTo(id: string | null) {
    setSearch("");
    setShowTrash(false);
    setSelected(new Set());
    setError(null);
    upload.moveOn();
    anchor.current = null;
    onFolderChange(id);
  }

  const openGuide = (handout: DoctorHandout, among: readonly DoctorHandout[]) =>
    void run(() => openInViewer(handout.id, among));
  const open = (entry: HandoutEntry) =>
    entry.type === "folder"
      ? goTo(entry.folder.id)
      : openGuide(
          entry.handout,
          entries.flatMap((item) => (item.type === "handout" ? [item.handout] : [])),
        );

  async function move(moving: readonly HandoutEntry[], toFolderId: string | null) {
    await moveHandouts(token, toSelection(moving), toFolderId);
    setSelected(new Set());
    await refresh();
  }

  async function give(handoutIds: string[]) {
    if (!giving || givingIds.length > 0) return;
    setGivingIds(handoutIds);
    await run(() => giving.onGive(handoutIds));
    setGivingIds([]);
    setSelected(new Set());
  }

  function select(entry: HandoutEntry, mode: SelectMode) {
    const from = entries.findIndex((item) => item.key === anchor.current);
    if (mode === "range" && from >= 0) {
      const to = entries.indexOf(entry);
      const range = entries.slice(Math.min(from, to), Math.max(from, to) + 1);
      setSelected(new Set(range.map((item) => item.key)));
      return;
    }
    anchor.current = entry.key;
    if (mode !== "toggle") {
      setSelected(new Set([entry.key]));
      return;
    }
    const next = new Set(selected);
    if (!next.delete(entry.key)) next.add(entry.key);
    setSelected(next);
  }

  const selectAll = () => setSelected(new Set(entries.map((entry) => entry.key)));
  const selectNone = () => setSelected(new Set());

  /** A menu or a drag on one of the selected things is for all of them. */
  const together = (entry: HandoutEntry) => (selected.has(entry.key) ? chosen : [entry]);

  function actionsFor(entry: HandoutEntry): ItemAction[] {
    const all = together(entry);
    const many = all.length > 1 ? ` ${all.length} items` : "";
    const replace =
      entry.type === "handout"
        ? [
            {
              label: "Replace…",
              run: () => setSourceTask({ type: "replace", handout: entry.handout }),
            },
          ]
        : [];
    return [
      { label: "Open", run: () => open(entry) },
      { label: "Rename…", run: () => setQuestion({ type: "rename", entry }) },
      ...replace,
      { label: `Move${many} to…`, run: () => setQuestion({ type: "move", entries: all }) },
      {
        label: `Move${many} to Trash…`,
        run: () => setQuestion({ type: "remove", entries: all }),
        destructive: true,
      },
    ];
  }

  // -- Dragging -------------------------------------------------------------

  const canDropIn = (toFolderId: string | null) => (event: DragEvent) =>
    dragged.current
      ? canMoveTo(tree, toSelection(dragged.current), toFolderId)
      : event.dataTransfer.types.includes("Files");

  const dropIn = (toFolderId: string | null) => (event: DragEvent) => {
    const moving = dragged.current;
    dragged.current = null;
    if (moving) void run(() => move(moving, toFolderId));
    else {
      void run(async () => upload.start(await pickedFromDrop(event.dataTransfer), toFolderId));
    }
  };

  const bodyDrop = useDropTarget(
    (event) => !showTrash && !dragged.current && canDropIn(here)(event),
    dropIn(here),
  );

  // -- Keyboard -------------------------------------------------------------

  function keyDown(event: KeyboardEvent) {
    const target = event.target as HTMLElement;
    if (!target.matches("[data-handout-item]")) return;
    const items = Array.from(
      body.current?.querySelectorAll<HTMLElement>("[data-handout-item]") ?? [],
    );
    const index = items.indexOf(target);
    const entry = entries[index];
    if (!entry) return;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") items[index + 1]?.focus();
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft") items[index - 1]?.focus();
    else if (event.key === "F2") setQuestion({ type: "rename", entry });
    else if (event.key === "Delete") setQuestion({ type: "remove", entries: together(entry) });
    else if (event.key === "a" && (event.metaKey || event.ctrlKey)) {
      selectAll();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  // -- Screen ---------------------------------------------------------------

  const isEmpty = tree.handouts.length === 0 && tree.folders.length === 0;
  const chosenGuides = chosen.flatMap((entry) =>
    entry.type === "handout" && !giving?.givenIds.includes(entry.handout.id)
      ? [entry.handout.id]
      : [],
  );

  const uploadButtons = (
    <div className="mt-4 flex flex-wrap justify-center gap-2">
      <Button type="button" size="sm" variant="outline" onClick={choosers.chooseFiles}>
        <Upload aria-hidden />
        Upload files
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={choosers.chooseFolder}>
        <FolderUp aria-hidden />
        Upload a folder
      </Button>
    </div>
  );

  const items = entries.map((entry) => {
    const id = entry.type === "handout" ? entry.handout.id : null;
    const parentId = entry.type === "folder" ? entry.folder.parentId : entry.handout.folderId;
    const isGiven = id !== null && Boolean(giving?.givenIds.includes(id));
    return (
      <HandoutItem
        key={entry.key}
        entry={entry}
        view={view}
        selected={selected.has(entry.key)}
        count={entry.type === "folder" ? tree.countInside(entry.folder.id) : 0}
        place={searching ? pathText(tree, parentId) : null}
        actions={actionsFor(entry)}
        hasGiveColumn={Boolean(giving)}
        give={
          giving && id !== null
            ? {
                state: isGiven ? "given" : givingIds.includes(id) ? "giving" : "ready",
                disabled: giving.room === 0 || givingIds.length > 0,
                run: () => void give([id]),
              }
            : null
        }
        onOpen={() => open(entry)}
        onSelect={(mode) => select(entry, mode)}
        onDragStart={(event) => {
          dragged.current = together(entry);
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", entryName(entry));
        }}
        onDragEnd={() => {
          dragged.current = null;
        }}
        canDrop={canDropIn(entry.type === "folder" ? entry.folder.id : null)}
        onDrop={dropIn(entry.type === "folder" ? entry.folder.id : null)}
      />
    );
  });

  const isAllSelected = entries.length > 0 && chosen.length === entries.length;
  const selectAllBox = (
    <Checkbox
      aria-label="Select all"
      title="Select all"
      checked={isAllSelected || (chosen.length > 0 && "indeterminate")}
      onCheckedChange={isAllSelected ? selectNone : selectAll}
    />
  );

  let content: ReactNode;
  if (library.isPending) {
    content = <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>;
  } else if (library.isError && !library.data) {
    content = (
      <div className="py-10 text-center text-sm text-muted-foreground" role="alert">
        Your handouts could not be loaded.{" "}
        <button
          type="button"
          className="font-medium text-primary hover:underline"
          onClick={() => void library.refetch()}
        >
          Try again
        </button>
      </div>
    );
  } else if (showTrash) {
    content = (
      <HandoutTrash
        library={library.data}
        busy={busy}
        onOpen={(handout) => openGuide(handout, [handout])}
        onHide={(entry) =>
          void run(async () => {
            await removeHandouts(token, toSelection([entry]), true);
            await refresh();
          })
        }
        onPutBack={(entry) =>
          void run(async () => {
            await restoreHandouts(token, toSelection([entry]));
            await refresh();
          })
        }
      />
    );
  } else if (entries.length === 0) {
    content = (
      <div className="px-4 py-10 text-center">
        <p className="text-sm font-medium text-foreground">
          {searching
            ? `Nothing matches “${search.trim()}”.`
            : isEmpty
              ? "No handouts yet"
              : "This folder is empty"}
        </p>
        {searching ? null : (
          <>
            <p className="mt-1 text-sm text-muted-foreground">
              Drop files or a whole folder here. Folders inside it are kept.
            </p>
            {uploadButtons}
          </>
        )}
      </div>
    );
  } else if (view === "icons") {
    content = (
      <>
        <div className="sticky top-0 z-10 flex items-center gap-4 border-b border-border bg-background px-3 py-1.5 text-xs text-muted-foreground">
          {selectAllBox}
          <SortButton label="Name" by="name" sort={sort} onSort={setSort} />
          <SortButton label="Given" by="given" sort={sort} onSort={setSort} />
          <SortButton label="Added" by="date" sort={sort} onSort={setSort} />
        </div>
        <ul
          className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2 p-3"
          aria-label="Handouts"
        >
          {items}
        </ul>
      </>
    );
  } else {
    content = (
      <>
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-border bg-background px-3 py-1.5 text-xs text-muted-foreground">
          {selectAllBox}
          <span className="w-5 shrink-0" aria-hidden />
          <SortButton label="Name" by="name" sort={sort} onSort={setSort} className="flex-1" />
          <span className="hidden w-32 shrink-0 md:block">Kind</span>
          <SortButton
            label="Given"
            by="given"
            sort={sort}
            onSort={setSort}
            className="hidden w-16 shrink-0 md:flex"
          />
          <SortButton
            label="Added"
            by="date"
            sort={sort}
            onSort={setSort}
            className="hidden w-24 shrink-0 md:flex"
          />
          <span className={cn("shrink-0", giving ? "w-28" : "w-7")} aria-hidden />
        </div>
        <ul className="divide-y divide-border/60" aria-label="Handouts">
          {items}
        </ul>
      </>
    );
  }

  return (
    <div className={cn("flex min-h-0 flex-col gap-3", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" size="sm" disabled={showTrash}>
              <Plus aria-hidden />
              New
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onSelect={() => setQuestion({ type: "new-folder" })}>
              <FolderPlus className="mr-2 h-4 w-4" aria-hidden />
              New folder
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={choosers.chooseFiles}>
              <Upload className="mr-2 h-4 w-4" aria-hidden />
              Upload files
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={choosers.chooseFolder}>
              <FolderUp className="mr-2 h-4 w-4" aria-hidden />
              Upload a folder
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setSourceTask({ type: "link", folderId: here })}>
              <Link2 className="mr-2 h-4 w-4" aria-hidden />
              Add a link
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Input
          type="search"
          className="h-8 min-w-0 flex-1 basis-24"
          placeholder="Search all folders"
          aria-label="Search all folders"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setSelected(new Set());
            setShowTrash(false);
          }}
        />
        <div className="flex rounded-md border border-border" role="group" aria-label="View">
          {(
            [
              ["list", "List view", List],
              ["icons", "Icon view", LayoutGrid],
            ] as const
          ).map(([name, label, Icon]) => (
            <button
              key={name}
              type="button"
              aria-label={label}
              aria-pressed={view === name}
              className={cn(
                "flex h-7 w-8 items-center justify-center rounded-[5px] focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                view === name ? "bg-muted text-foreground" : "text-muted-foreground",
              )}
              onClick={() => setView(name)}
            >
              <Icon className="h-4 w-4" aria-hidden />
            </button>
          ))}
        </div>
        <Button
          type="button"
          size="sm"
          variant={showTrash ? "secondary" : "ghost"}
          aria-label="Trash"
          aria-pressed={showTrash}
          className="px-2 sm:px-3"
          onClick={() => {
            setShowTrash(!showTrash);
            setSearch("");
            setSelected(new Set());
            upload.moveOn();
          }}
        >
          <Trash2 aria-hidden />
          <span className="hidden sm:inline">Trash</span>
        </Button>
      </div>

      <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <nav aria-label="Folder path" className="flex min-w-0 flex-wrap items-center text-sm">
          <Crumb
            name={HANDOUT_ROOT_NAME}
            current={here === null && !searching && !showTrash}
            onOpen={() => goTo(null)}
            canDrop={canDropIn(null)}
            onDrop={dropIn(null)}
          />
          {showTrash || searching ? (
            <CrumbEnd name={showTrash ? "Trash" : "Search results"} />
          ) : (
            tree
              .path(here)
              .map((folder) => (
                <Crumb
                  key={folder.id}
                  name={folder.name}
                  current={folder.id === here}
                  after
                  onOpen={() => goTo(folder.id)}
                  canDrop={canDropIn(folder.id)}
                  onDrop={dropIn(folder.id)}
                />
              ))
          )}
        </nav>
        {chosen.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Selected">
            <span className="px-1 text-xs text-muted-foreground" role="status">
              {chosen.length} selected
            </span>
            {giving && chosenGuides.length > 0 ? (
              <Button
                type="button"
                size="sm"
                className="h-7"
                disabled={givingIds.length > 0 || chosenGuides.length > giving.room}
                onClick={() => void give(chosenGuides)}
              >
                Give {chosenGuides.length}
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7"
              onClick={() => setQuestion({ type: "move", entries: chosen })}
            >
              Move
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7"
              onClick={() => setQuestion({ type: "remove", entries: chosen })}
            >
              Trash
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7"
              onClick={selectNone}
            >
              Clear
            </Button>
          </div>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {giving && chosenGuides.length > giving.room ? (
        <p className="text-sm text-muted-foreground" role="status">
          {giving.room === 0
            ? "This visit has the most handouts it can hold."
            : `This visit has room for ${giving.room} more.`}
        </p>
      ) : null}
      <HandoutUploadStatus upload={upload} />

      {often.length > 0 ? (
        <section aria-label="Recent and often given">
          <h3 className="text-xs font-medium text-muted-foreground">Recent and often given</h3>
          <div className="mt-1.5 flex gap-1.5 overflow-x-auto p-0.5 sm:flex-wrap">
            {often.map((handout) => {
              const isGiven = giving!.givenIds.includes(handout.id);
              return (
                <button
                  key={handout.id}
                  type="button"
                  className="inline-flex max-w-64 shrink-0 items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs hover:border-primary/60 hover:bg-muted/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                  aria-label={isGiven ? `${handout.title}, given` : `Give ${handout.title}`}
                  disabled={isGiven || giving!.room === 0 || givingIds.length > 0}
                  onClick={() => void give([handout.id])}
                >
                  <HandoutIcon
                    kind={handout.kind}
                    className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                  />
                  <span className="truncate">{handout.title}</span>
                  <span className="shrink-0 text-primary">{isGiven ? "Given" : "Give"}</span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      <div
        ref={body}
        className={cn(
          "min-h-48 flex-1 overflow-y-auto rounded-md border border-border",
          bodyDrop.isOver && "border-primary bg-primary/5 ring-1 ring-primary",
        )}
        aria-busy={busy || upload.busy}
        onClick={(event) => {
          if (event.target === event.currentTarget) selectNone();
        }}
        onKeyDown={keyDown}
        {...bodyDrop.dropProps}
      >
        {content}
      </div>
      <p className="text-xs text-muted-foreground">{HANDOUT_PRIVACY_NOTE}</p>

      {choosers.inputs}
      {viewer}
      <HandoutSourceDialog
        token={token}
        task={sourceTask}
        onClose={() => setSourceTask(null)}
        onSaved={() => {
          setSourceTask(null);
          void refresh();
        }}
      />
      {question?.type === "new-folder" ? (
        <NameDialog
          title="New folder"
          action="Create"
          onClose={() => setQuestion(null)}
          onSave={async (name) => {
            await createHandoutFolder(token, name, here);
            setSearch("");
            await refresh();
          }}
        />
      ) : null}
      {question?.type === "rename" ? (
        <NameDialog
          title={`Rename ${entriesLabel([question.entry])}`}
          action="Rename"
          initial={entryName(question.entry)}
          hint={
            question.entry.type === "handout" ? "Printed on the prescription." : undefined
          }
          onClose={() => setQuestion(null)}
          onSave={async (name) => {
            const { entry } = question;
            if (entry.type === "folder") await renameHandoutFolder(token, entry.folder.id, name);
            else await renameHandout(token, entry.handout.id, name);
            await refresh();
          }}
        />
      ) : null}
      {question?.type === "move" ? (
        <MoveDialog
          tree={tree}
          entries={question.entries}
          fromFolderId={here}
          onClose={() => setQuestion(null)}
          onMove={(toFolderId) => move(question.entries, toFolderId)}
        />
      ) : null}
      {question?.type === "remove" ? (
        <RemoveDialog
          tree={tree}
          entries={question.entries}
          onClose={() => setQuestion(null)}
          onRemove={async (hideFromPatients) => {
            await removeHandouts(token, toSelection(question.entries), hideFromPatients);
            setSelected(new Set());
            await refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function SortButton({
  label,
  by,
  sort,
  onSort,
  className,
}: {
  label: string;
  by: HandoutSort;
  sort: HandoutSort;
  onSort: (sort: HandoutSort) => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={sort === by}
      aria-label={`Sort by ${label.toLowerCase()}`}
      className={cn(
        "flex items-center gap-1 rounded-sm text-left hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        sort === by && "font-medium text-foreground",
        className,
      )}
      onClick={() => onSort(by)}
    >
      {label}
      {sort === by ? <ArrowDown className="h-3 w-3" aria-hidden /> : null}
    </button>
  );
}

function CrumbEnd({ name }: { name: string }) {
  return (
    <span className="flex items-center">
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="px-1.5 font-medium text-foreground">{name}</span>
    </span>
  );
}

function Crumb({
  name,
  current,
  after = false,
  onOpen,
  canDrop,
  onDrop,
}: {
  name: string;
  current: boolean;
  after?: boolean;
  onOpen: () => void;
  canDrop: (event: DragEvent) => boolean;
  onDrop: (event: DragEvent) => void;
}) {
  const { isOver, dropProps } = useDropTarget(canDrop, onDrop);
  return (
    <span className="flex min-w-0 items-center">
      {after ? (
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      ) : null}
      <button
        type="button"
        aria-current={current ? "page" : undefined}
        className={cn(
          "min-w-0 break-words rounded px-1.5 py-0.5 text-left hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          current ? "font-medium text-foreground" : "text-muted-foreground",
          isOver && "bg-primary/15 ring-2 ring-primary",
        )}
        onClick={onOpen}
        {...dropProps}
      >
        {name}
      </button>
    </span>
  );
}
