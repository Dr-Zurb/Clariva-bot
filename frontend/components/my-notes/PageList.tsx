"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Check, Search } from "lucide-react";
import { dayName } from "@/lib/my-notes/day";
import { pageKey } from "@/lib/my-notes/notes-store";
import { cn } from "@/lib/utils";
import type { NotePageSummary } from "@/types/own-note";
import { PageMenu } from "./PageMenu";

const TITLE_MAX = 80;

/** With fewer pages than this, looking is quicker than typing. */
const FIND_FROM = 9;

export const pageName = (title: string | null | undefined): string => title?.trim() || "Untitled";

interface Row {
  key: string;
  name: string;
  note?: string;
  can: "nothing" | "delete" | "rename and delete";
}

interface PageListProps {
  pages: NotePageSummary[];
  today: string;
  /** The page on show. */
  selected: string;
  /** The page on show is new and still blank, so it is not in `pages`. */
  onNewPage: boolean;
  onPick: (key: string) => void;
  onRename: (key: string, title: string) => void;
  onDelete: (key: string) => Promise<void>;
  /** Why the last change did not go through. */
  problem?: string | null;
  /** Puts the keyboard on the list as it appears. */
  takeFocus?: boolean;
  className?: string;
}

/** Every page: today, the ones the doctor named, last written on first, then earlier days. */
export function PageList({
  pages,
  today,
  selected,
  onNewPage,
  onPick,
  onRename,
  onDelete,
  problem,
  takeFocus = false,
  className,
}: PageListProps) {
  const box = useRef<HTMLDivElement>(null);
  const [find, setFind] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const nameBox = useRef<HTMLInputElement>(null);
  /** Pages on their way out, until the server says they are gone. */
  const [leaving, setLeaving] = useState<string[]>([]);

  useEffect(() => {
    if (takeFocus) box.current?.focus();
  }, [takeFocus]);

  const wanted = find.trim().toLowerCase();
  const matches = ({ name, note = "" }: Row) => `${name} ${note}`.toLowerCase().includes(wanted);
  const named = pages.filter(({ day }) => day === null);
  const top: Row[] = [
    { key: today, name: "Today", note: dayName(today, today), can: "nothing" as const },
    ...(onNewPage ? [{ key: selected, name: "New page", can: "nothing" as const }] : []),
    ...named.map((page) => ({
      key: pageKey(page),
      name: pageName(page.title),
      can: "rename and delete" as const,
    })),
  ].filter(matches);
  const days: Row[] = pages
    .filter(({ day }) => day !== null && day !== today)
    .map((page) => ({
      key: pageKey(page),
      name: dayName(page.day!, today),
      can: "delete" as const,
    }))
    .filter(matches);
  const canFind = pages.length >= FIND_FROM;

  const focusRow = (key: string) =>
    requestAnimationFrame(() =>
      (
        box.current?.querySelector<HTMLElement>(`[data-page="${key}"]`) ?? box.current
      )?.focus(),
    );
  /** Saves what is in the name box. Leaving the box counts too, unless it was given up. */
  const finishRename = ({ key, name }: Row) => {
    const title = nameBox.current?.value.trim();
    setRenaming(null);
    if (title && title !== name) onRename(key, title);
  };
  const remove = async (key: string) => {
    box.current?.focus();
    setLeaving((keys) => [...keys, key]);
    await onDelete(key);
    setLeaving((keys) => keys.filter((other) => other !== key));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
    // A page's menu hangs outside the list and has keys of its own. So does the name box.
    if (!event.currentTarget.contains(event.target as Node) || renaming) return;
    const input = box.current?.querySelector("input");
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const stops = Array.from(box.current?.querySelectorAll<HTMLElement>("input, [data-page]") ?? []);
      const at = stops.indexOf(event.target as HTMLElement);
      const onShow = stops.find((stop) => stop.getAttribute("aria-pressed") === "true");
      const next = stops[at + (event.key === "ArrowDown" ? 1 : -1)];
      (at === -1 ? (onShow ?? stops[0]) : next)?.focus();
    } else if (event.target === input) {
      const first = top[0] ?? days[0];
      if (event.key !== "Enter" || !first) return;
      event.preventDefault();
      onPick(first.key);
    } else if (event.key.length === 1 && event.key !== " ") {
      // Typing on the list goes to the Find box.
      input?.focus();
    }
  };

  const row = (page: Row) => {
    const { key, name, note, can } = page;
    if (renaming === key) {
      return (
        <div
          key={key}
          className="flex h-10 shrink-0 items-center rounded-md bg-background ring-2 ring-inset ring-ring sm:h-8"
        >
          <input
            ref={nameBox}
            type="text"
            defaultValue={name}
            maxLength={TITLE_MAX}
            aria-label={`New name for ${name}`}
            autoFocus
            onFocus={(event) => event.target.select()}
            onBlur={() => finishRename(page)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Escape") {
                // Gives up on the new name only. The list stays open.
                event.stopPropagation();
                event.currentTarget.value = name;
              } else if (event.key !== "Enter") return;
              event.preventDefault();
              finishRename(page);
              focusRow(key);
            }}
            className="h-full min-w-0 flex-1 bg-transparent pl-2.5 text-base focus:outline-none sm:text-sm"
          />
          <button
            type="button"
            tabIndex={-1}
            aria-label="Save name"
            title="Save name"
            // The box keeps the keyboard, so it is saved once and not by leaving it too.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              finishRename(page);
              focusRow(key);
            }}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-primary hover:bg-primary/10 sm:h-8 sm:w-8"
          >
            <Check className="h-4 w-4" aria-hidden />
          </button>
        </div>
      );
    }
    return (
      <div
        key={key}
        className={cn(
          "flex shrink-0 items-center rounded-md",
          key === selected ? "bg-primary/10 text-primary" : "hover:bg-muted",
          leaving.includes(key) && "pointer-events-none opacity-50",
        )}
      >
        <button
          type="button"
          data-page={key}
          aria-pressed={key === selected}
          onClick={() => onPick(key)}
          className={cn(
            "flex h-10 min-w-0 flex-1 items-center gap-2 rounded-md px-2.5 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:h-8",
            key === selected && "font-medium",
          )}
        >
          <span className="truncate">{name}</span>
          {note ? (
            <span className="ml-auto shrink-0 text-xs font-normal text-muted-foreground">
              {note}
            </span>
          ) : null}
        </button>
        {can === "nothing" ? null : (
          <PageMenu
            name={name}
            onRename={can === "rename and delete" ? () => setRenaming(key) : undefined}
            onDelete={() => void remove(key)}
          />
        )}
      </div>
    );
  };

  return (
    <div
      ref={box}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className={cn("flex min-h-0 flex-col focus:outline-none", className)}
    >
      {canFind ? (
        <div className="relative mx-2 mt-2">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            type="text"
            value={find}
            aria-label="Find a page"
            placeholder="Find a page"
            onChange={(event) => setFind(event.target.value)}
            // 16px on a phone, or iPhones zoom the page in on focus.
            className="h-9 w-full rounded-md border border-input bg-transparent pl-8 pr-2 text-base placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring sm:h-8 sm:text-sm"
          />
        </div>
      ) : null}
      {problem ? (
        <p role="alert" className="px-4 pt-2 text-sm text-destructive">
          {problem}
        </p>
      ) : null}
      <nav
        aria-label="Pages"
        className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain p-2"
      >
        {top.map(row)}
        {days.length > 0 ? (
          <h3 className="shrink-0 px-2.5 pb-1 pt-3 text-xs font-medium text-muted-foreground">
            Earlier days
          </h3>
        ) : null}
        {days.map(row)}
        {top.length + days.length === 0 ? (
          <p className="px-2.5 py-2 text-sm text-muted-foreground">No page with that name.</p>
        ) : null}
      </nav>
    </div>
  );
}
