/**
 * My notes: the pictures on this screen, and sending new ones to the server.
 *
 * It lives beside the pages, above the pad, so a picture still being sent is not
 * lost by closing the pad. Nothing is written to the browser's storage.
 */

import type { NotePicture } from "@/types/own-note";

const EDGE_MAX = 2000;
const JPEG_QUALITY = 0.85;
const RETRY_AFTER_MS = 10_000;
/** A link that does not work this soon after it was made will not work at all. */
const NEW_LINK_MS = 60_000;

export interface PicturesApi {
  save: (id: string, file: Blob) => Promise<void>;
  link: (id: string) => Promise<string>;
}

export interface PictureView {
  url: string | null;
  /** "refused": the server will not take it. "gone": it could not be found or loaded. */
  state: "loading" | "shown" | "saving" | "waiting" | "refused" | "gone";
  /** The server's reason, when it refused. */
  reason?: string;
}

const LOADING: PictureView = { url: null, state: "loading" };

const statusOf = (error: unknown): number => (error as { status?: number } | null)?.status ?? 0;
const isRefusal = (status: number): boolean =>
  status >= 400 && status < 500 && status !== 401 && status !== 429;

/** A smaller copy as JPEG. Making a new one also leaves out where the photo was taken. */
async function shrink(file: Blob): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, EDGE_MAX / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const context = canvas.getContext("2d")!;
  // JPEG has no see-through parts. Without this they turn black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, "image/jpeg", JPEG_QUALITY),
  );
  if (!blob) throw new Error("The picture could not be made smaller");
  return { blob, width, height };
}

export class NotePictures {
  private readonly views = new Map<string, PictureView>();
  private readonly toSend = new Map<string, Blob>();
  private readonly linkedAt = new Map<string, number>();
  private readonly listeners = new Set<() => void>();
  private retry: number | undefined;

  constructor(private readonly api: PicturesApi) {}

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  view(id: string): PictureView {
    return this.views.get(id) ?? LOADING;
  }

  /** "saving" and "waiting" mean a picture is only on this screen. */
  readonly status = (): "saved" | "saving" | "waiting" => {
    if (this.toSend.size === 0) return "saved";
    const waits = Array.from(this.toSend.keys()).some((id) => this.view(id).state === "waiting");
    return waits ? "waiting" : "saving";
  };

  /** Shows the picture at once and sends it. Fails when the file cannot be opened as one. */
  async add(file: Blob): Promise<NotePicture> {
    const { blob, width, height } = await shrink(file);
    const id = crypto.randomUUID();
    this.toSend.set(id, blob);
    this.put(id, { url: URL.createObjectURL(blob), state: "saving" });
    void this.send(id);
    return { id, width, height };
  }

  /** Finds a picture's link, unless it is here already. */
  async load(id: string): Promise<void> {
    if (this.views.has(id)) return;
    this.put(id, LOADING);
    try {
      const url = await this.api.link(id);
      this.linkedAt.set(id, Date.now());
      this.put(id, { url, state: "shown" });
    } catch {
      this.put(id, { url: null, state: "gone" });
    }
  }

  /** Tries again to send a picture, or to find it. */
  async tryAgain(id: string): Promise<void> {
    if (this.toSend.has(id)) return this.flush();
    this.views.delete(id);
    await this.load(id);
  }

  /** The browser could not show the picture. Most often its link has run out. */
  async didNotShow(id: string): Promise<void> {
    const linkedAt = this.linkedAt.get(id);
    if (linkedAt === undefined) return;
    if (Date.now() - linkedAt < NEW_LINK_MS) this.put(id, { url: null, state: "gone" });
    else await this.tryAgain(id);
  }

  /** Sends everything that is waiting, now. */
  readonly flush = (): void => {
    Array.from(this.toSend.keys()).forEach((id) => {
      if (this.view(id).state === "waiting") void this.send(id);
    });
  };

  private put(id: string, view: PictureView): void {
    this.views.set(id, view);
    this.listeners.forEach((listener) => listener());
  }

  private async send(id: string): Promise<void> {
    const { url } = this.view(id);
    this.put(id, { url, state: "saving" });
    try {
      await this.api.save(id, this.toSend.get(id)!);
      this.toSend.delete(id);
      this.put(id, { url, state: "shown" });
    } catch (error) {
      if (isRefusal(statusOf(error))) {
        this.toSend.delete(id);
        this.put(id, { url, state: "refused", reason: (error as Error).message });
        return;
      }
      this.put(id, { url, state: "waiting" });
      window.clearTimeout(this.retry);
      this.retry = window.setTimeout(this.flush, RETRY_AFTER_MS);
    }
  }
}
