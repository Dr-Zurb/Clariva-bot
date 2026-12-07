/**
 * prescribe-pad (pad-12): whether the visit on screen shows the Prescribe page
 * in place of the four SOAP tabs.
 *
 * The visit shell publishes it from its own tab set, so search, the `/` bar
 * and the jump all follow the mode the doctor is looking at (PF-1, PF-2).
 * In SOAP mode it stays `false` and nothing changes (PF-3). Holds no patient
 * data.
 */

import { useSyncExternalStore } from "react";

let onScreen = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): boolean {
  return onScreen;
}

function getServerSnapshot(): boolean {
  return false;
}

export function setPrescribePageOnScreen(next: boolean): void {
  if (onScreen === next) return;
  onScreen = next;
  Array.from(listeners).forEach((listener) => listener());
}

export function isPrescribePageOnScreen(): boolean {
  return onScreen;
}

export function usePrescribePageOnScreen(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
