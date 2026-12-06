"use client";

/**
 * prescribe-pad: the `Rx pad | SOAP` switch swaps the visit's whole tab set in
 * place (the cockpit's layout storage key changes with it). That swap already
 * renders off the click, as a React transition. A pane that normally paints a
 * placeholder first, to keep a single tab add quick, should draw its content
 * at once during a swap: the placeholder only reads as a flash there (seen
 * 6 Dec 2026 on Objective, ~110 ms).
 *
 * `useTabSetSwapping()` is true in the render that swaps the tab set, and false
 * again once that swap has been drawn. Read it once, when a pane mounts.
 */

import {
  createContext,
  startTransition,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const TabSetSwapContext = createContext(false);

export function useTabSetSwapping(): boolean {
  return useContext(TabSetSwapContext);
}

export function TabSetSwapProvider({
  swapKey,
  children,
}: {
  /** Changes when the tab set is swapped in place. */
  swapKey: string;
  children: ReactNode;
}): JSX.Element {
  const [settledKey, setSettledKey] = useState(swapKey);
  const swapping = swapKey !== settledKey;
  useEffect(() => {
    if (!swapping) return;
    startTransition(() => setSettledKey(swapKey));
  }, [swapKey, swapping]);
  return (
    <TabSetSwapContext.Provider value={swapping}>{children}</TabSetSwapContext.Provider>
  );
}
