"use client";

/**
 * The text editor is the heavy part of My notes, so it comes after the page has
 * loaded and not with it. By the time a doctor opens the pad it is there.
 */

import { useCallback, useEffect, useState } from "react";

type EditorCode = typeof import("./NotePageEditor");

let loaded: EditorCode | null = null;

export async function loadNoteEditor(): Promise<EditorCode> {
  loaded ??= await import("./NotePageEditor");
  return loaded;
}

export function useNoteEditor(): {
  code: EditorCode | null;
  failed: boolean;
  tryAgain: () => void;
} {
  const [code, setCode] = useState(loaded);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    loadNoteEditor().then(setCode, () => setFailed(true));
  }, []);
  useEffect(load, [load]);
  return { code, failed, tryAgain: load };
}
