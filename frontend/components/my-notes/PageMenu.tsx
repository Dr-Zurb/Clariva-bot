"use client";

import { useEffect, useRef, useState } from "react";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const ITEM = "min-h-10 px-2.5 sm:min-h-8";

interface PageMenuProps {
  name: string;
  /** Left out for a day, which keeps its date as its name. */
  onRename?: () => void;
  onDelete: () => void;
}

/** Rename and Delete for one page of the list. Delete asks in the same place. */
export function PageMenu({ name, onRename, onDelete }: PageMenuProps) {
  /** Rename and Delete put the keyboard elsewhere, so closing must not bring it back here. */
  const movedOn = useRef(false);
  const label = onRename ? `Rename or delete ${name}` : `Delete ${name}`;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={label}
        title={onRename ? "Rename or delete" : "Delete"}
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[state=open]:bg-foreground/10 data-[state=open]:text-foreground sm:h-8 sm:w-8"
      >
        {onRename ? (
          <MoreHorizontal className="h-4 w-4" aria-hidden />
        ) : (
          <Trash2 className="h-3.5 w-3.5" aria-hidden />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="rounded-lg"
        onCloseAutoFocus={(event) => {
          if (movedOn.current) event.preventDefault();
          movedOn.current = false;
        }}
      >
        <Choices
          name={name}
          onRename={
            onRename &&
            (() => {
              movedOn.current = true;
              onRename();
            })
          }
          onDelete={() => {
            movedOn.current = true;
            onDelete();
          }}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** What is inside the open menu. It is made afresh each time, so it never opens on the question. */
function Choices({ name, onRename, onDelete }: PageMenuProps) {
  const [asking, setAsking] = useState(!onRename);
  const keep = useRef<HTMLDivElement>(null);
  const remove = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (asking) keep.current?.focus();
  }, [asking]);

  if (!asking) {
    return (
      <div className="w-36">
        <DropdownMenuItem onSelect={onRename} className={ITEM}>
          <Pencil aria-hidden />
          Rename
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={(event) => {
            event.preventDefault();
            setAsking(true);
          }}
          className={cn(ITEM, "text-destructive focus:bg-destructive/10 focus:text-destructive")}
        >
          <Trash2 aria-hidden />
          Delete
        </DropdownMenuItem>
      </div>
    );
  }
  return (
    // Narrow enough to stay inside the list of the full view.
    <div className="w-[12.5rem] select-none p-2">
      <p className="line-clamp-3 text-sm font-medium [overflow-wrap:anywhere]">Delete “{name}”?</p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Everything on it goes too. This cannot be undone.
      </p>
      <div
        className="mt-3 grid grid-cols-2 gap-2"
        onKeyDown={(event) => {
          // The two sit side by side, so the side arrows move between them as well.
          if (event.key === "ArrowLeft") keep.current?.focus();
          if (event.key === "ArrowRight") remove.current?.focus();
        }}
      >
        <DropdownMenuItem
          ref={keep}
          className={cn(ITEM, "justify-center rounded-md border border-input font-medium")}
        >
          Keep
        </DropdownMenuItem>
        <DropdownMenuItem
          ref={remove}
          onSelect={onDelete}
          className={cn(
            ITEM,
            "justify-center rounded-md bg-destructive font-medium text-destructive-foreground focus:bg-destructive/85 focus:text-destructive-foreground",
          )}
        >
          Delete
        </DropdownMenuItem>
      </div>
    </div>
  );
}
