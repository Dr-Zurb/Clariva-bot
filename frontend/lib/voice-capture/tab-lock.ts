/**
 * One recorder per consult (BC-6).
 *
 * Uses the Web Locks API, which Chrome and Edge have: the first tab to ask
 * holds the lock for the whole capture; a second tab is told no at once and
 * does not record. The lock is released when the capture ends or the tab
 * closes, so a reload can take it again.
 *
 * `useTabPresenceClaim` only warns a doctor about two tabs; it does not stop
 * the second one recording. This lock does.
 */

export interface TabLockHandle {
  release(): void;
}

export type TabLockAcquirer = (name: string) => Promise<TabLockHandle | null>;

interface LockManagerLike {
  request(
    name: string,
    options: { ifAvailable: boolean },
    callback: (lock: unknown) => Promise<void> | void,
  ): Promise<unknown>;
}

export function lockNameFor(sessionId: string): string {
  return `consult-voice-capture:${sessionId}`;
}

/** Real lock. Resolves null when another tab already holds it. */
export const acquireWebLock: TabLockAcquirer = (name) => {
  const locks = (typeof navigator !== "undefined"
    ? (navigator as Navigator & { locks?: LockManagerLike }).locks
    : undefined);
  if (!locks || typeof locks.request !== "function") {
    // Supported browsers all have Web Locks; without it, do not claim a lock
    // we cannot hold. Treat as "another tab" so nothing double-records.
    return Promise.resolve(null);
  }
  return new Promise<TabLockHandle | null>((resolve) => {
    let release: () => void = () => {};
    const held = new Promise<void>((r) => {
      release = r;
    });
    locks
      .request(name, { ifAvailable: true }, (lock) => {
        if (lock === null) {
          resolve(null);
          return;
        }
        resolve({ release: () => release() });
        return held;
      })
      .catch(() => resolve(null));
  });
};

/** In-page lock for tests: one holder per name. */
export function createMemoryTabLock(): TabLockAcquirer {
  const held = new Set<string>();
  return async (name) => {
    if (held.has(name)) return null;
    held.add(name);
    let released = false;
    return {
      release() {
        if (released) return;
        released = true;
        held.delete(name);
      },
    };
  };
}
