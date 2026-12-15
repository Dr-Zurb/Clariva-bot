"use client";

/** Ways to take files from the doctor's computer: dropping them, or choosing them. */

import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { HANDOUT_FILE_TYPES } from "@/lib/handouts";
import { pickedFromChooser, type PickedFile } from "@/lib/handout-upload";

/** Highlights the place under the pointer, and takes the drop. */
export function useDropTarget(
  canDrop: (event: DragEvent) => boolean,
  onDrop: (event: DragEvent) => void,
) {
  const [isOver, setIsOver] = useState(false);
  const accept = (event: DragEvent) => {
    if (!canDrop(event)) return;
    event.preventDefault();
    event.stopPropagation();
    setIsOver(true);
  };
  return {
    isOver,
    dropProps: {
      // Both are needed: a quick drop can come before the first "over".
      onDragEnter: accept,
      onDragOver: accept,
      onDragLeave: (event: DragEvent) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsOver(false);
      },
      onDrop: (event: DragEvent) => {
        setIsOver(false);
        if (!canDrop(event)) return;
        event.preventDefault();
        event.stopPropagation();
        onDrop(event);
      },
    },
  };
}

/** A file dropped beside the target would open in this tab and close the visit. */
export function useKeepPageOnDrop(): void {
  useEffect(() => {
    const keepPage = (event: globalThis.DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    window.addEventListener("dragover", keepPage);
    window.addEventListener("drop", keepPage);
    return () => {
      window.removeEventListener("dragover", keepPage);
      window.removeEventListener("drop", keepPage);
    };
  }, []);
}

export interface FileChoosers {
  chooseFiles: () => void;
  chooseFolder: () => void;
  /** Has to be on the page for the choosers to open. */
  inputs: ReactNode;
}

export function useFileChoosers(onPicked: (picked: PickedFile[]) => void): FileChoosers {
  const files = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement | null>(null);

  const shared = {
    type: "file",
    multiple: true,
    className: "sr-only",
    tabIndex: -1,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      const picked = pickedFromChooser(event.target.files ?? []);
      event.target.value = "";
      if (picked.length > 0) onPicked(picked);
    },
  } as const;

  return {
    chooseFiles: () => files.current?.click(),
    chooseFolder: () => folder.current?.click(),
    inputs: (
      <>
        <input
          {...shared}
          ref={files}
          accept={HANDOUT_FILE_TYPES.join(",")}
          aria-label="Files from this computer"
        />
        <input
          {...shared}
          ref={(input) => {
            folder.current = input;
            // React does not know this attribute. It makes the chooser pick a folder.
            input?.setAttribute("webkitdirectory", "");
          }}
          aria-label="Folder from this computer"
        />
      </>
    ),
  };
}
