"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { isHaloSenseEnabled } from "@/lib/liora/enabled";
import { readHaloSenseOpen, writeHaloSenseOpen } from "@/lib/liora/open-state";
import { isHaloSenseOffered, resolveHaloSensePage } from "@/lib/liora/page-map";

/**
 * Open, close, and the wall. The draft lives only in this state.
 * Entering a one-patient page closes her and drops the text.
 * A reload keeps the panel open. The typed chat is not stored.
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
  const openerRef = useRef<HTMLElement | null>(null);
  const hydrated = useRef(false);

  useEffect(() => {
    if (waiting) return;
    if (!offered) {
      setOpen(false);
      setDraft("");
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
    pageName: page.name,
    pageKey: page.pageKey,
    pageKind: page.kind,
    setDraft,
    openPanel,
    closePanel,
  };
}
