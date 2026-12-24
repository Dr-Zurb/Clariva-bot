"use client";

import { createContext, useContext } from "react";

export interface Help {
  /** There is an answer the person has not read. */
  unread: boolean;
  open: () => void;
}

export const HelpContext = createContext<Help | null>(null);

/** Null outside the doctor's and the front desk's screens. */
export const useHelp = (): Help | null => useContext(HelpContext);
