"use client";

import { createContext, useContext } from "react";

export interface MyNotes {
  open: boolean;
  /** Something typed has not reached the server, and trying again has not helped yet. */
  notSaved: boolean;
  /** "⌘J" or "Ctrl J". */
  shortcut: string;
  toggle: () => void;
}

export const MyNotesContext = createContext<MyNotes | null>(null);

/** Null outside the doctor's pages, where there are no notes to open. */
export const useMyNotes = (): MyNotes | null => useContext(MyNotesContext);
