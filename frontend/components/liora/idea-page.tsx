"use client";

import { createContext, useContext } from "react";

import type { HaloSenseBoardCounts } from "@/components/liora/social-starter";

export interface HaloSenseIdeaBridge {
  titles: string[];
  counts: HaloSenseBoardCounts;
  add: (titles: string[]) => Promise<void>;
}

const IdeaPageContext = createContext<(pageKey: string | null) => void>(() => {});
const IdeaBridgeContext = createContext<(bridge: HaloSenseIdeaBridge | null) => void>(() => {});

/** The open Social sheet tells the shell which page to report. The URL stays on Social. */
export function HaloSenseIdeaPageProvider({
  children,
  onChange,
}: {
  children: React.ReactNode;
  onChange: (pageKey: string | null) => void;
}): JSX.Element {
  return <IdeaPageContext.Provider value={onChange}>{children}</IdeaPageContext.Provider>;
}

export function useHaloSenseIdeaPage(): (pageKey: string | null) => void {
  return useContext(IdeaPageContext);
}

/** The Social board registers the titles already in Ideas, and how to add more. */
export function HaloSenseIdeaBridgeProvider({
  children,
  onChange,
}: {
  children: React.ReactNode;
  onChange: (bridge: HaloSenseIdeaBridge | null) => void;
}): JSX.Element {
  return <IdeaBridgeContext.Provider value={onChange}>{children}</IdeaBridgeContext.Provider>;
}

export function useHaloSenseIdeaBridge(): (bridge: HaloSenseIdeaBridge | null) => void {
  return useContext(IdeaBridgeContext);
}
