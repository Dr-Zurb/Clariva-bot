"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

const FLASH_MS = 1000;

export const DESTINATION_FLASH_CLASS =
  "ring-2 ring-inset ring-primary/50 bg-primary/10";

interface DestinationFlashValue {
  flashingPaneIds: ReadonlySet<string>;
  flashPanes: (paneIds: readonly string[]) => void;
}

const DestinationFlashContext = createContext<DestinationFlashValue>({
  flashingPaneIds: new Set(),
  flashPanes: () => {},
});

export function DestinationFlashProvider({
  children,
  resolvePaneId,
}: {
  children: ReactNode;
  /**
   * prescribe-pad pad-12: maps a requested pane to the one on screen, so a
   * flash meant for a SOAP tab lights the Prescribe tab in that mode.
   */
  resolvePaneId?: (paneId: string) => string;
}): JSX.Element {
  const [flashingPaneIds, setFlashingPaneIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const timerRef = useRef<number | null>(null);

  const resolveRef = useRef(resolvePaneId);
  resolveRef.current = resolvePaneId;

  const flashPanes = useCallback((paneIds: readonly string[]) => {
    const resolve = resolveRef.current;
    const unique = Array.from(
      new Set(
        paneIds.filter(Boolean).map((id) => (resolve ? resolve(id) : id)),
      ),
    );
    if (unique.length === 0) return;
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    setFlashingPaneIds(new Set(unique));
    timerRef.current = window.setTimeout(() => {
      setFlashingPaneIds(new Set());
      timerRef.current = null;
    }, FLASH_MS);
  }, []);

  const value = useMemo(
    () => ({ flashingPaneIds, flashPanes }),
    [flashingPaneIds, flashPanes],
  );

  return (
    <DestinationFlashContext.Provider value={value}>
      {children}
    </DestinationFlashContext.Provider>
  );
}

export function useDestinationFlash(): DestinationFlashValue {
  return useContext(DestinationFlashContext);
}
