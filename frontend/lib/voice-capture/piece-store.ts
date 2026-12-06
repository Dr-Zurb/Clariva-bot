/**
 * Pieces kept on the device until the server confirms them (bvr-10 §3).
 *
 * IndexedDB survives a reload and a crash, so a piece is never lost between
 * "cut" and "confirmed" (BC-5). A piece is deleted the moment the server
 * confirms or refuses it, and very old leftovers are dropped unsent.
 *
 * The in-memory store has the same behaviour and is used by tests.
 */

import type { VoicePiece } from "./types";

export interface VoicePieceStore {
  put(piece: VoicePiece): Promise<void>;
  delete(key: string): Promise<void>;
  /** Pieces for one consult, oldest first (stretch, then seq). */
  listForSession(sessionId: string): Promise<VoicePiece[]>;
  /** Removes pieces cut before `cutBefore`. Returns how many were removed. */
  purgeOlderThan(cutBefore: number): Promise<number>;
}

export function pieceKey(sessionId: string, stretch: number, seq: number): string {
  return `${sessionId}|${stretch}|${seq}`;
}

function byOrder(a: VoicePiece, b: VoicePiece): number {
  return a.stretch - b.stretch || a.seq - b.seq;
}

export function createMemoryPieceStore(): VoicePieceStore & { readonly size: number } {
  const pieces = new Map<string, VoicePiece>();
  return {
    get size() {
      return pieces.size;
    },
    async put(piece) {
      pieces.set(piece.key, piece);
    },
    async delete(key) {
      pieces.delete(key);
    },
    async listForSession(sessionId) {
      return Array.from(pieces.values()).filter((p) => p.sessionId === sessionId).sort(byOrder);
    },
    async purgeOlderThan(cutBefore) {
      let removed = 0;
      Array.from(pieces.entries()).forEach(([key, piece]) => {
        if (piece.cutAt < cutBefore) {
          pieces.delete(key);
          removed += 1;
        }
      });
      return removed;
    },
  };
}

const DB_NAME = "consult-voice-pieces";
const DB_VERSION = 1;
const STORE = "pieces";
const BY_SESSION = "by_session";
const BY_CUT_AT = "by_cut_at";

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("indexeddb request failed"));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("indexeddb transaction aborted"));
    tx.onerror = () => reject(tx.error ?? new Error("indexeddb transaction failed"));
  });
}

/** IndexedDB store for the browser. Opens lazily on first use. */
export function createIndexedDbPieceStore(factory: IDBFactory = indexedDB): VoicePieceStore {
  let dbPromise: Promise<IDBDatabase> | null = null;

  function open(): Promise<IDBDatabase> {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = factory.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE)) {
            const store = db.createObjectStore(STORE, { keyPath: "key" });
            store.createIndex(BY_SESSION, "sessionId", { unique: false });
            store.createIndex(BY_CUT_AT, "cutAt", { unique: false });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => {
          dbPromise = null;
          reject(req.error ?? new Error("indexeddb open failed"));
        };
      });
    }
    return dbPromise;
  }

  return {
    async put(piece) {
      const db = await open();
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(piece);
      await txDone(tx);
    },
    async delete(key) {
      const db = await open();
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(key);
      await txDone(tx);
    },
    async listForSession(sessionId) {
      const db = await open();
      const tx = db.transaction(STORE, "readonly");
      const rows = await requestToPromise(
        tx.objectStore(STORE).index(BY_SESSION).getAll(IDBKeyRange.only(sessionId)),
      );
      return (rows as VoicePiece[]).sort(byOrder);
    },
    async purgeOlderThan(cutBefore) {
      const db = await open();
      const tx = db.transaction(STORE, "readwrite");
      const index = tx.objectStore(STORE).index(BY_CUT_AT);
      const keys = await requestToPromise(index.getAllKeys(IDBKeyRange.upperBound(cutBefore, true)));
      for (const key of keys) tx.objectStore(STORE).delete(key);
      await txDone(tx);
      return keys.length;
    },
  };
}
