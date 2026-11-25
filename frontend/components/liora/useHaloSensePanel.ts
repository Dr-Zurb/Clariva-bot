"use client";

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

import type { HaloSenseReply } from "@/lib/liora/api";
import { isHaloSenseEnabled } from "@/lib/liora/enabled";
import { readHaloSenseOpen, writeHaloSenseOpen } from "@/lib/liora/open-state";
import { isHaloSenseOffered, resolveHaloSensePage } from "@/lib/liora/page-map";

/** One line in the open tab. Nothing here is written to storage or the server. */
export interface HaloSenseChatTurn {
  id: number;
  role: "doctor" | "assistant";
  text: string;
  reply?: HaloSenseReply;
  sentAs?: string;
  /** The thumb on this reply, while the chat is open. */
  rating?: "up" | "down";
  /** A doctor message that got no answer. It stays in the chat so the words are kept. */
  state?: "failed" | "stopped";
  error?: string;
}

/** The conversation the shell holds for the life of the dashboard tab. */
export interface HaloSenseChat {
  turns: HaloSenseChatTurn[];
  addedLists: number[];
  keptNotes: number[];
  skippedNotes: number[];
  nextId: number;
}

export type HaloSenseChatChange = Dispatch<SetStateAction<HaloSenseChat>>;

export function emptyHaloSenseChat(): HaloSenseChat {
  return { turns: [], addedLists: [], keptNotes: [], skippedNotes: [], nextId: 1 };
}

/**
 * Open, close, the draft, and the chat. All of it lives only in this state.
 * Closing the panel keeps the chat. Entering a one-patient page closes her,
 * drops the draft, and clears the chat. A reload starts empty because nothing
 * is stored. Signing out unmounts the dashboard, which drops this state.
 * While the server switch is still loading, the saved open flag stays put.
 */
export function useHaloSensePanel(pathname: string | null, serverOn: boolean | null = true) {
  const enabled = isHaloSenseEnabled();
  const page = resolveHaloSensePage(pathname);
  const pageOffered = isHaloSenseOffered(pathname);
  const waiting = enabled && serverOn === null && pageOffered;
  const offered = enabled && serverOn === true && pageOffered;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [chat, setChat] = useState<HaloSenseChat>(emptyHaloSenseChat);
  const openerRef = useRef<HTMLElement | null>(null);
  const hydrated = useRef(false);

  useEffect(() => {
    if (waiting) return;
    if (!offered) {
      setOpen(false);
      setDraft("");
      setChat(emptyHaloSenseChat());
      writeHaloSenseOpen(false);
      return;
    }
    if (hydrated.current) return;
    hydrated.current = true;
    if (readHaloSenseOpen()) setOpen(true);
  }, [offered, waiting]);

  const openPanel = useCallback(
    (text: string, opener: HTMLElement | null) => {
      if (!offered) return;
      openerRef.current = opener;
      setDraft(text);
      setOpen(true);
      writeHaloSenseOpen(true);
    },
    [offered],
  );

  const closePanel = useCallback(() => {
    setOpen(false);
    writeHaloSenseOpen(false);
    const opener = openerRef.current;
    openerRef.current = null;
    requestAnimationFrame(() => {
      if (opener?.isConnected) opener.focus();
    });
  }, []);

  return {
    offered,
    open: offered && open,
    draft,
    chat,
    setChat,
    pageName: page.name,
    pageKey: page.pageKey,
    pageKind: page.kind,
    setDraft,
    openPanel,
    closePanel,
  };
}
