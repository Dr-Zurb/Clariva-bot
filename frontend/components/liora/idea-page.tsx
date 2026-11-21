"use client";

import { createContext, useContext } from "react";

export interface HaloSenseIdeaBridge {
  titles: string[];
  add: (titles: string[]) => Promise<void>;
}

const IdeaPageContext = createContext<(on: boolean) => void>(() => {});
const IdeaBridgeContext = createContext<(bridge: HaloSenseIdeaBridge | null) => void>(() => {});

/** The open idea sheet tells the shell to report the idea page. The URL stays on Social. */
export function HaloSenseIdeaPageProvider({
  children,
  onChange,
}: {
  children: React.ReactNode;
  onChange: (on: boolean) => void;
}): JSX.Element {
  return <IdeaPageContext.Provider value={onChange}>{children}</IdeaPageContext.Provider>;
}

export function useHaloSenseIdeaPage(): (on: boolean) => void {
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
