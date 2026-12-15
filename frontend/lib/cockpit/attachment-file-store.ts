/**
 * Holds a visit's uploaded files in memory so the popup can show them at once.
 *
 * Files are fetched with `no-store`, so the browser does not keep them in its
 * own cache, and everything here is let go when the doctor leaves the visit.
 * PHI-safe: never logs ids, file names or links.
 */

import { releaseReportPdf } from "@/lib/cockpit/report-pdf";

/** Signed links last 5 minutes; an older one is renewed before it is used. */
export const LINK_FRESH_MS = 4 * 60 * 1000;

export interface AttachmentFileStore {
  /** The file's address in memory, or null when it is not here yet. */
  peek(id: string): string | null;
  /** Fetches the file once and returns its address in memory. */
  load(id: string): Promise<string>;
  /** Starts `load` ahead of time. Does nothing when the device saves data. */
  prefetch(id: string): void;
  /**
   * A signed link that still works. `renew` always asks the server, which is
   * what records in the access log that the file was opened.
   */
  link(id: string, opts?: { renew?: boolean }): Promise<string>;
  /** Keeps a file this device has just uploaded, so it is not fetched back. */
  put(id: string, file: Blob): Promise<void>;
  drop(id: string): void;
  clear(): void;
}

/** True when the device or browser asks sites to use less data. */
export function savesData(): boolean {
  if (typeof navigator === "undefined") return false;
  const { connection } = navigator as Navigator & {
    connection?: { saveData?: boolean };
  };
  return connection?.saveData === true;
}

export function createAttachmentFileStore(
  requestLink: (id: string) => Promise<string>
): AttachmentFileStore {
  const ready = new Map<string, string>();
  const loading = new Map<string, Promise<string>>();
  const links = new Map<string, { url: string; at: number }>();
  const asking = new Map<string, Promise<string>>();
  let visit = new AbortController();

  const keep = (id: string, blob: Blob): string => {
    const address = URL.createObjectURL(blob);
    ready.set(id, address);
    return address;
  };

  const drop = (id: string) => {
    loading.delete(id);
    const address = ready.get(id);
    if (!address) return;
    ready.delete(id);
    releaseReportPdf(address);
    URL.revokeObjectURL(address);
  };

  const link: AttachmentFileStore["link"] = (id, { renew = false } = {}) => {
    const held = links.get(id);
    if (!renew && held && Date.now() - held.at < LINK_FRESH_MS) {
      return Promise.resolve(held.url);
    }
    const pending = asking.get(id);
    if (pending) return pending;
    const request = requestLink(id)
      .then((url) => {
        if (asking.get(id) === request) links.set(id, { url, at: Date.now() });
        return url;
      })
      .finally(() => {
        if (asking.get(id) === request) asking.delete(id);
      });
    asking.set(id, request);
    return request;
  };

  const load: AttachmentFileStore["load"] = (id) => {
    const address = ready.get(id);
    if (address) return Promise.resolve(address);
    const pending = loading.get(id);
    if (pending) return pending;
    const { signal } = visit;
    const fetchFile = async (): Promise<string> => {
      const response = await fetch(await link(id), {
        cache: "no-store",
        signal,
      });
      if (!response.ok) {
        // The link may have run out early. The next try asks for a new one.
        links.delete(id);
        throw new Error("fetch");
      }
      const blob = await response.blob();
      // The visit was left, or the file removed, while this was on its way.
      if (signal.aborted || loading.get(id) !== request) {
        throw new Error("dropped");
      }
      return keep(id, blob);
    };
    const request: Promise<string> = fetchFile().finally(() => {
      if (loading.get(id) === request) loading.delete(id);
    });
    loading.set(id, request);
    return request;
  };

  return {
    peek: (id) => ready.get(id) ?? null,
    load,
    prefetch(id) {
      if (savesData()) return;
      load(id).catch(() => undefined);
    },
    link,
    async put(id, file) {
      const { signal } = visit;
      // Copied, so it still opens if the file on the device is moved or changed.
      const bytes = await file.arrayBuffer();
      if (signal.aborted) return;
      drop(id);
      keep(id, new Blob([bytes], { type: file.type }));
    },
    drop,
    clear() {
      visit.abort();
      visit = new AbortController();
      loading.clear();
      asking.clear();
      links.clear();
      for (const id of Array.from(ready.keys())) drop(id);
    },
  };
}
