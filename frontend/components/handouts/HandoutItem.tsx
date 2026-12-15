"use client";

/**
 * One folder or guide in the library. It works as on a computer: a click selects,
 * a double click or Enter opens, a right click shows the menu, and it can be
 * dragged. On a touch screen a tap opens a folder and selects a guide.
 */

import { useRef, type DragEvent, type KeyboardEvent, type MouseEvent } from "react";
import { Check, Folder, Loader2, MoreHorizontal } from "lucide-react";
import { useDropTarget } from "@/components/handouts/file-input";
import { HandoutIcon } from "@/components/handouts/HandoutIcon";
import { YoutubePicture } from "@/components/handouts/YoutubePicture";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDateMedium } from "@/lib/format-date";
import { handoutKindLine } from "@/lib/handouts";
import { entryName, type HandoutEntry } from "@/lib/handout-tree";
import { cn } from "@/lib/utils";

export type HandoutView = "list" | "icons";
/** This one only, this one as well, or all up to this one. */
export type SelectMode = "one" | "toggle" | "range";

export interface ItemAction {
  label: string;
  run: () => void;
  destructive?: boolean;
}

export interface HandoutItemProps {
  entry: HandoutEntry;
  view: HandoutView;
  selected: boolean;
  /** Guides inside a folder. */
  count: number;
  /** Where it is kept. Shown in search results. */
  place: string | null;
  actions: readonly ItemAction[];
  /** Keeps the columns in line when only some rows have a Give button. */
  hasGiveColumn: boolean;
  /** In a visit, for a guide. */
  give: { state: "ready" | "giving" | "given"; disabled: boolean; run: () => void } | null;
  onOpen: () => void;
  onSelect: (mode: SelectMode) => void;
  onDragStart: (event: DragEvent) => void;
  onDragEnd: () => void;
  canDrop: (event: DragEvent) => boolean;
  onDrop: (event: DragEvent) => void;
}

export function HandoutItem({
  entry,
  view,
  selected,
  count,
  place,
  actions,
  hasGiveColumn,
  give,
  onOpen,
  onSelect,
  onDragStart,
  onDragEnd,
  canDrop,
  onDrop,
}: HandoutItemProps) {
  const pointer = useRef("mouse");
  const { isOver, dropProps } = useDropTarget(canDrop, onDrop);
  const name = entryName(entry);
  const isFolder = entry.type === "folder";
  const inList = view === "list";

  function click(event: MouseEvent) {
    // A screen reader's click has no pointer and counts zero clicks.
    const byTouch = pointer.current === "touch" || event.detail === 0;
    if (byTouch) {
      if (isFolder) onOpen();
      else onSelect("toggle");
    } else if (event.shiftKey) onSelect("range");
    else onSelect(event.metaKey || event.ctrlKey ? "toggle" : "one");
  }

  function keyDown(event: KeyboardEvent) {
    if (event.key === "Enter") onOpen();
    else if (event.key === " ") onSelect("toggle");
    else return;
    event.preventDefault();
  }

  const icon =
    entry.type === "folder" ? (
      <Folder
        className={cn("shrink-0 fill-sky-400/70 text-sky-600", inList ? "h-5 w-5" : "h-12 w-12")}
        aria-hidden
      />
    ) : entry.handout.youtubeId && !inList ? (
      <YoutubePicture youtubeId={entry.handout.youtubeId} className="h-12" />
    ) : (
      <HandoutIcon
        kind={entry.handout.kind}
        className={cn("shrink-0 text-muted-foreground", inList ? "h-5 w-5" : "h-12 w-12")}
      />
    );
  const folderLine = count === 0 ? "Empty" : count === 1 ? "1 handout" : `${count} handouts`;
  const kindLine = entry.type === "folder" ? folderLine : handoutKindLine(entry.handout);

  const giveButton = give ? (
    give.state === "given" ? (
      <span className="inline-flex items-center gap-1 px-2 text-xs font-medium text-primary">
        <Check className="h-4 w-4" aria-hidden />
        Given
      </span>
    ) : (
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-7"
        aria-label={`Give ${name}`}
        disabled={give.disabled}
        onClick={give.run}
      >
        {give.state === "giving" ? <Loader2 className="animate-spin" aria-hidden /> : null}
        Give
      </Button>
    )
  ) : null;

  const menuButton = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`Options for ${name}`}
        >
          <MoreHorizontal className="h-4 w-4" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {actions.map((action) => (
          <DropdownMenuItem
            key={action.label}
            className={cn(action.destructive && "text-destructive focus:text-destructive")}
            onSelect={action.run}
          >
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const checkbox = (
    <Checkbox
      aria-label={`Select ${name}`}
      checked={selected}
      onCheckedChange={() => onSelect("toggle")}
    />
  );

  const main = (
    <div
      role="button"
      tabIndex={0}
      data-handout-item
      aria-label={isFolder ? `${name}, folder, ${folderLine}` : name}
      aria-pressed={selected}
      className={cn(
        "flex min-w-0 cursor-default select-none rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        inList ? "flex-1 items-center gap-3 py-2" : "w-full flex-col items-center gap-2 px-1 pb-1 pt-4 text-center",
      )}
      onPointerDown={(event) => {
        pointer.current = event.pointerType || "mouse";
      }}
      onClick={click}
      onDoubleClick={() => {
        if (pointer.current !== "touch") onOpen();
      }}
      onKeyDown={keyDown}
    >
      {icon}
      <span className={cn("min-w-0", inList && "flex-1")}>
        <span
          className={cn("block break-words text-sm text-foreground", !inList && "line-clamp-3")}
          title={name}
        >
          {name}
        </span>
        {place ? <span className="block text-xs text-muted-foreground">in {place}</span> : null}
        <span className={cn("block text-xs text-muted-foreground", inList && "md:hidden")}>
          {kindLine}
        </span>
      </span>
      {inList ? (
        <>
          <span className="hidden w-32 shrink-0 truncate text-xs text-muted-foreground md:block">
            {kindLine}
          </span>
          <span className="hidden w-16 shrink-0 text-xs text-muted-foreground md:block">
            {entry.type === "handout" && entry.handout.useCount > 0
              ? `${entry.handout.useCount}×`
              : ""}
          </span>
          <span className="hidden w-24 shrink-0 text-xs text-muted-foreground md:block">
            {entry.type === "handout" ? formatDateMedium(entry.handout.versionAddedAt) : ""}
          </span>
        </>
      ) : null}
    </div>
  );

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <li
          draggable
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          {...(isFolder ? dropProps : {})}
          className={cn(
            inList
              ? "flex items-center gap-3 px-3"
              : "group relative flex flex-col items-center rounded-md border border-transparent",
            selected ? "bg-primary/10" : "hover:bg-muted/60",
            isOver && "bg-primary/15 ring-2 ring-inset ring-primary",
          )}
        >
          {inList ? (
            <>
              {checkbox}
              {main}
              <div className={cn("flex shrink-0 items-center justify-end gap-1", hasGiveColumn && "min-w-28")}>
                {giveButton}
                {menuButton}
              </div>
            </>
          ) : (
            <>
              <div className="absolute left-1.5 top-1.5">{checkbox}</div>
              <div className="absolute right-0.5 top-0">{menuButton}</div>
              {main}
              {give ? <div className="flex h-9 items-center">{giveButton}</div> : null}
            </>
          )}
        </li>
      </ContextMenuTrigger>
      <ContextMenuContent>
        {actions.map((action) => (
          <ContextMenuItem
            key={action.label}
            className={cn(action.destructive && "text-destructive focus:text-destructive")}
            onSelect={action.run}
          >
            {action.label}
          </ContextMenuItem>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  );
}
